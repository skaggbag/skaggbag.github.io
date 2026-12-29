// General Roman Calendar as observed in the dioceses of the United States.
// References: USCCB Liturgical Year & Calendar and Proper Calendar for the U.S.
// https://www.usccb.org/prayer-worship/liturgical-year
// https://www.usccb.org/prayer-and-worship/liturgical-year-and-calendar/proper-calendar
// https://www.usccb.org/resources/newsletter-2023-11.pdf (Baptism on Monday exception)
// This is a civil-date calculation; transition evenings are explicitly identified.
function easterDate(year = new Date().getFullYear()) {
    const a = year % 19;
    const b = Math.floor(year / 100);
    const c = year % 100;
    const d = Math.floor(b / 4);
    const e = b % 4;
    const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4);
    const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31);
    const day = ((h + l - 7 * m + 114) % 31) + 1;
    return {year, month, day};
}
// Work with UTC day numbers to avoid daylight-saving jumps. Extract the civil
// date from the visitor's local clock, not the server's timezone.
const dayNumber = (year, month, day) => Date.UTC(year, month - 1, day) / 86400000;
const weekday = day => new Date(day * 86400000).getUTCDay();
const sundayOnOrAfter = day => day + (7 - weekday(day)) % 7;
function liturgicalBoundaries(year) {
    const easter = easterDate(year);
    const easterDay = dayNumber(year, easter.month, easter.day);
    const epiphany = sundayOnOrAfter(dayNumber(year, 1, 2));
    const epiphanyDate = new Date(epiphany * 86400000).getUTCDate();
    // In the U.S., Epiphany is transferred to January 2–8. If Jan. 7
    // or Jan. 8, Baptism is the next Monday, otherwise the next Sunday.
    const baptism = epiphany + (epiphanyDate >= 7 ? 1 : 7);
    return {
        baptism,
        ashWednesday: easterDay - 46,
        holyThursday: easterDay - 3,
        holySaturday: easterDay - 1,
        easter: easterDay,
        pentecost: easterDay + 49,
        advent: sundayOnOrAfter(dayNumber(year, 11, 27)),
        christmasEve: dayNumber(year, 12, 24),
        christmas: dayNumber(year, 12, 25)
    };
}
function getLiturgicalSeason(date = new Date()) {
    const year = date.getFullYear();
    const today = dayNumber(year, date.getMonth() + 1, date.getDate());
    const b = liturgicalBoundaries(year);
    if (today <= b.baptism || today >= b.christmas) return 'Christmas';
    if (today === b.christmasEve) return 'Advent / Christmas (vigil)';
    if (today >= b.advent) return 'Advent';
    if (today === b.holyThursday) return 'Lent / Paschal Triduum (evening)';
    if (today === b.holySaturday) return 'Paschal Triduum / Easter (vigil)';
    if (today > b.holyThursday && today < b.easter) return 'Paschal Triduum';
    if (today >= b.easter && today <= b.pentecost) return 'Easter';
    if (today >= b.ashWednesday && today < b.holyThursday) return 'Lent';
    return 'Ordinary Time';
}
if (typeof document !== 'undefined') {
    const refresh = () => {
        const seasonElement = document.getElementById('liturgical-season');
        if (seasonElement) seasonElement.textContent = 'Current Liturgical Season: ' + getLiturgicalSeason();
    };
    document.addEventListener('DOMContentLoaded', refresh);
    window.addEventListener('pageshow', refresh);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
    // Update even if the website is left open across midnight.
    setInterval(refresh, 60000);
}
if (typeof module !== 'undefined') module.exports = {easterDate, liturgicalBoundaries, getLiturgicalSeason};
