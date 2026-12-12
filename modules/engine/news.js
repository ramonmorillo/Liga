export function addNews(state, type, text, importance = 'media') {
  state.recentNews.unshift({
    season: state.season,
    matchday: state.currentMatchday,
    type,
    text,
    importance,
    dateLabel: `Temporada ${state.season} · Semana ${state.currentMatchday}`,
  });
  state.recentNews = state.recentNews.slice(0, 120);
}

export function registerMatchdaySummary(state, allReports) {
  const topScorers = allReports.flatMap((game) => game.topScorers).slice(0, 12);
  const injuries = allReports.flatMap((game) => game.injuries).slice(0, 8);
  const cards = allReports.flatMap((game) => game.cards).slice(0, 8);
  const bigMatch = [...allReports].sort((a, b) => ((b.attendance?.occupancy || 0) + b.topScorers.length * 6) - ((a.attendance?.occupancy || 0) + a.topScorers.length * 6))[0];
  const standoutPlayer = topScorers[0]?.name || allReports[0]?.mvp || 'Sin destacar';

  const summary = {
    season: state.season,
    matchday: state.currentMatchday,
    matches: allReports,
    topScorers,
    injuries,
    cards,
    bigMatch: bigMatch ? `${bigMatch.homeName} ${bigMatch.score} ${bigMatch.awayName}` : '—',
    standoutPlayer,
  };

  state.matchdaySummaries.push(summary);
  state.history.matchdays.push(summary);
  state.matchdaySummaries = state.matchdaySummaries.slice(-120);
  return summary;
}
