export async function fetchAndCacheShabbatTimes(year = new Date().getFullYear(), geonameid = 293397) {
  try {
    const cacheKey = `shabbat_times_${year}_${geonameid}`;
    const cached = localStorage.getItem(cacheKey);
    if (cached) return JSON.parse(cached);

    const res = await fetch(`https://www.hebcal.com/hebcal?v=1&cfg=json&year=${year}&c=on&geonameid=${geonameid}&M=on`);
    const data = await res.json();

    const shabbatMap = {};
    let currentCandles = null;

    data.items.forEach(item => {
      if (item.category === 'candles') {
        currentCandles = item.date;
      } else if (item.category === 'havdalah' && currentCandles) {
        // Find the Friday date string (e.g., "2026-08-28")
        const fridayDateStr = currentCandles.split('T')[0];
        shabbatMap[fridayDateStr] = {
          start: currentCandles,
          end: item.date
        };
        currentCandles = null;
      }
    });

    localStorage.setItem(cacheKey, JSON.stringify(shabbatMap));
    
    // Also set a generic pointer to the current year's map for synchronous access
    localStorage.setItem('current_shabbat_map', JSON.stringify(shabbatMap));

    return shabbatMap;
  } catch (error) {
    console.error("Failed to fetch Hebcal API", error);
    return null;
  }
}
