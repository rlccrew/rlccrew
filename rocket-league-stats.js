const TRACKER_API = "https://public-api.tracker.gg/v2/rocket-league/standard/profile";

const allowedPlatforms = new Set(["steam", "epic", "psn", "xbl"]);
const statNames = ["matchesPlayed", "wins", "goals", "assists", "saves", "shots", "mvps", "score"];

function displayValue(stats, name) {
  const stat = stats?.[name];
  if (!stat) return "—";
  return stat.displayValue ?? stat.value ?? "—";
}

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Metoda niedozwolona." });
  }

  const platform = String(req.query.platform || "").toLowerCase();
  const nickname = String(req.query.nickname || "").trim();
  if (!allowedPlatforms.has(platform) || !nickname) {
    return res.status(400).json({ error: "Podaj prawidłową platformę i nick." });
  }

  const apiKey = process.env.TRACKER_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      error: "Integracja API nie jest jeszcze skonfigurowana. Dodaj TRACKER_API_KEY po stronie serwera."
    });
  }

  try {
    const identifier = encodeURIComponent(nickname);
    const response = await fetch(`${TRACKER_API}/${platform}/${identifier}`, {
      headers: {
        "TRN-Api-Key": apiKey,
        "Accept": "application/json"
      }
    });
    const payload = await response.json();

    if (!response.ok) {
      const message = response.status === 404
        ? "Nie znaleziono profilu dla podanej platformy i nicku."
        : "Tracker Network nie zwrócił danych statystyk.";
      return res.status(response.status).json({ error: message });
    }

    const data = payload.data;
    const overview = data?.segments?.find(segment => segment.type === "overview") || data?.segments?.[0];
    const stats = overview?.stats || {};

    return res.status(200).json({
      playerName: data?.platformInfo?.platformUserHandle || nickname,
      matches: displayValue(stats, statNames[0]),
      wins: displayValue(stats, statNames[1]),
      goals: displayValue(stats, statNames[2]),
      assists: displayValue(stats, statNames[3]),
      saves: displayValue(stats, statNames[4]),
      shots: displayValue(stats, statNames[5]),
      mvps: displayValue(stats, statNames[6]),
      score: displayValue(stats, statNames[7])
    });
  } catch (error) {
    console.error("Błąd pobierania statystyk Rocket League:", error);
    return res.status(502).json({ error: "Nie udało się połączyć z API statystyk." });
  }
};
