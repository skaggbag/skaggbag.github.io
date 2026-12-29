const test = require('node:test');
const assert = require('node:assert/strict');
const {getLiturgicalSeason: season, easterDate, liturgicalBoundaries} = require('../scripts/liturgical-season.js');
const date = (y,m,d) => new Date(y,m-1,d,12);
const cases = [
    // USCCB 2026 and 2027 published calendars.
    [2026,1,1,'Christmas'], [2026,1,11,'Christmas'], [2026,1,12,'Ordinary Time'],
    [2026,2,17,'Ordinary Time'], [2026,2,18,'Lent'],
    [2026,4,1,'Lent'], [2026,4,2,'Lent / Paschal Triduum (evening)'],
    [2026,4,3,'Paschal Triduum'],[2026,4,4,'Paschal Triduum / Easter (vigil)'],
    [2026,4,5,'Easter'], [2026,5,24,'Easter'],[2026,5,25,'Ordinary Time'],
    [2026,11,28,'Ordinary Time'], [2026,11,29,'Advent'],
    [2026,12,23,'Advent'], [2026,12,24,'Advent / Christmas (vigil)'],
    [2026,12,25,'Christmas'],[2026,12,29,'Christmas'],[2026,12,31,'Christmas'],
    [2027,1,1,'Christmas'], [2027,1,10,'Christmas'], [2027,1,11,'Ordinary Time'],
    [2027,2,9,'Ordinary Time'], [2027,2,10,'Lent'], [2027,3,28,'Easter'],
    [2027,5,16,'Easter'], [2027,5,17,'Ordinary Time'],[2027,11,28,'Advent'],
    // Baptism exception documented in the USCCB 2024 advisory.
    [2024,1,7,'Christmas'],[2024,1,8,'Christmas'],[2024,1,9,'Ordinary Time'],
    [2023,1,9,'Christmas'],[2023,1,10,'Ordinary Time']
];
test('matches liturgical dates and transition evenings', () => {
    for (const [y,m,d,expected] of cases) assert.equal(season(date(y,m,d)),expected,`${y}-${m}-${d}`);
});
test('all annual boundaries are ordered and move with Easter, Advent, and Epiphany', () => {
    for (let y=1900;y<=2100;y++) {
        const b = liturgicalBoundaries(y);
        const e = easterDate(y);
        assert.equal(new Date(Date.UTC(y,e.month-1,e.day)).getUTCDay(),0);
        assert.equal(b.easter-b.ashWednesday,46);
        assert.equal(b.pentecost-b.easter,49);
        const a = new Date(b.advent*86400000);
        assert.equal(a.getUTCDay(),0);
        assert.ok(b.advent>=Date.UTC(y,10,27)/86400000&&b.advent<=Date.UTC(y,11,3)/86400000);
        const bap = new Date(b.baptism*86400000);
        assert.ok(bap.getUTCDate()>=7&&bap.getUTCDate()<=13);
        assert.equal(season(date(y,1,1)),'Christmas');
        assert.equal(season(date(y,12,31)),'Christmas');
        assert.ok(b.baptism<b.ashWednesday&&b.ashWednesday<b.easter&&b.easter<b.pentecost&&b.pentecost<b.advent);
    }
});
