/* Hiding listings from the published site (see worker/src/index.js).
   Listings hidden online are filtered out as soon as a page loads; the
   laptop's next scheduled update also removes them from the data. */
(function () {
  // Set after deploying the worker (worker/README.md). Empty = feature off.
  const API = "https://listings-hide-service.cambodia-maps.workers.dev";
  const KEY = "lt-passcode";

  const H = (LT.Hide = { enabled: !!API });

  H.passcode = () => { try { return localStorage.getItem(KEY) || ""; } catch (e) { return ""; } };
  H.forget = () => { try { localStorage.removeItem(KEY); } catch (e) {} };

  // Listings minus the ones hidden online. If the service can't be reached,
  // show everything rather than nothing.
  H.filter = async function (listings) {
    if (!API) return listings;
    try {
      const r = await fetch(API + "/hidden", { cache: "no-store" });
      const hidden = new Set((await r.json()).hidden || []);
      return listings.filter(l => !hidden.has(l.id));
    } catch (e) {
      return listings;
    }
  };

  H.check = async function (pass) {
    const r = await fetch(API + "/check", { headers: { Authorization: "Bearer " + pass } });
    if (r.ok) { try { localStorage.setItem(KEY, pass); } catch (e) {} }
    return r.ok;
  };

  // hidden: true hides, false undoes. Throws with a readable message.
  H.set = async function (ids, hidden) {
    const r = await fetch(API + "/hide", {
      method: "POST",
      headers: { Authorization: "Bearer " + H.passcode(), "Content-Type": "application/json" },
      body: JSON.stringify({ ids, hidden }),
    });
    if (r.status === 401) { H.forget(); throw new Error("The passcode was not accepted. Please sign in again."); }
    if (!r.ok) throw new Error("Couldn't save. Check the internet connection and try again.");
  };
})();
