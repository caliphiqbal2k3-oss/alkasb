// AL KASB · starter roadmap (editable in the app; adjusted later after talking with Khalifa's friend)
import * as db from './db.js';

const R = {
  leila: ['Leila Gharani', 'https://www.youtube.com/@LeilaGharani'],
  exceljet: ['ExcelJet', 'https://exceljet.net/'],
  alex: ['Alex The Analyst', 'https://www.youtube.com/@AlexTheAnalyst'],
  mslearn: ['Microsoft Learn', 'https://learn.microsoft.com/en-us/training/courses/pl-300t00'],
  cube: ['Guy in a Cube', 'https://www.youtube.com/@GuyInACube'],
  sqlbolt: ['SQLBolt', 'https://sqlbolt.com/'],
  hackerrank: ['HackerRank', 'https://www.hackerrank.com/domains/sql'],
  kaggle: ['Kaggle', 'https://www.kaggle.com/datasets'],
  bayanat: ['Bayanat.ae', 'https://bayanat.ae/'],
};

const PLAN = [
  { name: 'Excel', color: '#15803D', icon: 'excel', start: '2027-01-01', end: '2027-03-31', why: 'Asked for in about 1 in 6 UAE job ads',
    stages: [
      ['Fundamentals', 'You can build a clean table and total it without help.', ['Cells, formatting and tables', 'Basic formulas: SUM, AVERAGE, IF', 'Sorting and filtering']],
      ['Intermediate', 'You can turn messy raw data into a clear summary report, without help.', ['IF and nested IF', 'SUMIFS and COUNTIFS', 'XLOOKUP and INDEX/MATCH', 'Pivot tables', 'Charts that tell a story']],
      ['Advanced', 'You can build a refreshable Excel dashboard from raw files.', ['Power Query basics', 'Cleaning data with Power Query', 'Dynamic arrays: FILTER, SORT, UNIQUE', 'Dashboard layout in Excel']],
      ['Project', 'Your UAE data report is finished and posted on LinkedIn.', ['Pick a UAE dataset on Bayanat', 'Clean and organise the data', 'Build the report', 'Post it on LinkedIn']],
    ],
    resources: [
      ['Excel lessons', 'leila', 'video'], ['Formula guide', 'exceljet', 'article'], ['Data Analyst Bootcamp', 'alex', 'video'], ['UAE open data', 'bayanat', 'practice']],
  },
  { name: 'Power BI', color: '#A16207', icon: 'pbi', start: '2027-04-01', end: '2027-06-30', why: 'A top tool for analyst roles in the Gulf',
    stages: [
      ['Basics', 'You can load a file and build a first report with five visuals.', ['Install Power BI Desktop', 'Load and shape data', 'First report and visuals']],
      ['Data modelling', 'You can connect several tables correctly and write simple measures.', ['Relationships and star schema', 'DAX basics: SUM and CALCULATE', 'Measures and calculated columns']],
      ['Reports', 'You can build an interactive dashboard someone else can use.', ['Interactive dashboards', 'Filters, slicers and drill-down', 'Publishing and sharing']],
      ['Project', 'Your UAE inflation dashboard is finished and posted.', ['Find UAE inflation data', 'Model the data', 'Build the dashboard', 'Post it on LinkedIn']],
    ],
    resources: [['PL-300 learning path', 'mslearn', 'article'], ['Power BI tips', 'cube', 'video'], ['Data Analyst Bootcamp', 'alex', 'video']],
  },
  { name: 'SQL', color: '#C2410C', icon: 'sql', start: '2027-07-01', end: '2027-08-31', why: 'Lets you pull data straight from company databases',
    stages: [
      ['Basics', 'You can answer simple questions from one table.', ['SELECT and WHERE', 'ORDER BY and LIMIT', 'Totals with GROUP BY']],
      ['Joining tables', 'You can combine several tables to answer a business question.', ['INNER and LEFT JOIN', 'Subqueries', 'CASE WHEN']],
      ['Advanced', 'You can solve medium HackerRank SQL problems on your own.', ['Window functions', 'CTEs with WITH', 'Practice on HackerRank']],
      ['Project', 'Your SQL sales analysis is shown in Power BI and posted.', ['Pick a sales dataset on Kaggle', 'Answer 10 questions with SQL', 'Show results in Power BI', 'Post it on LinkedIn']],
    ],
    resources: [['Interactive lessons', 'sqlbolt', 'practice'], ['SQL practice problems', 'hackerrank', 'practice'], ['Practice datasets', 'kaggle', 'practice']],
  },
];

export function seedIfEmpty() {
  if (db.all('skills').length) return false;
  PLAN.forEach((s, si) => {
    const skill_id = db.put('skills', { name: s.name, color: s.color, icon: s.icon, focus_start: s.start, focus_end: s.end, why: s.why, sort: si, level: 'Beginner', target: 'Job-ready' });
    s.stages.forEach(([title, done_when, topics], gi) => {
      const stage_id = db.put('stages', { skill_id, title, done_when, sort: gi });
      topics.forEach((t, ti) => db.put('topics', { skill_id, stage_id, title: t, sort: ti, est_min: 45 }));
    });
    s.resources.forEach(([title, key, kind]) => db.put('resources', { skill_id, title, source: R[key][0], url: R[key][1], kind }));
  });
  return true;
}

// starter projects, certificate and career steps (only once: never re-added after you delete them)
export function seedExtras() {
  let added = false;
  const sk = (n) => db.all('skills').find(s => s.name === n)?.id || null;
  if (!db.everHad('projects')) {
    [['UAE tourism report', 'Excel', '2027-03-31', 'Clean UAE tourism data from Bayanat and summarise it with pivot tables and charts.'],
     ['UAE inflation dashboard', 'Power BI', '2027-06-30', 'An interactive dashboard showing how UAE prices changed over the years.'],
     ['Sales analysis with SQL', 'SQL', '2027-08-31', 'Answer real business questions from a sales database, then show the results in Power BI.']]
      .forEach(([title, s, due, description]) => db.put('projects', { title, skill_id: sk(s), due, description, status: 'Idea' }));
    added = true;
  }
  if (!db.everHad('certificates')) {
    db.put('certificates', { title: 'Microsoft PL-300 (Power BI Data Analyst)', target: '2027-09-15', progress: 0, passed: false, optional: false });
    db.put('certificates', { title: 'Google Data Analytics Certificate', target: null, progress: 0, passed: false, optional: true });
    added = true;
  }
  if (!db.everHad('career_items')) {
    ['Write a one-page CV', 'Get the CV checked by the university careers office', 'Complete LinkedIn: photo, headline and about', 'Add skills and projects to LinkedIn',
     'Post each finished project on LinkedIn', 'Practise common interview questions', 'Set job alerts on LinkedIn and Bayt', 'Apply for 5 internships or graduate roles']
      .forEach((title, i) => db.put('career_items', { title, done: false, sort: i }));
    added = true;
  }
  return added;
}
