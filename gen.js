const urls={
"Study Planner":"https://amer-karim-study-planner.vercel.app",
"Team Streak":"https://amer-karim-team-streak.vercel.app",
"Timed Quiz":"https://amer-karim-timed-quiz.vercel.app",
"Circuit Solver":"https://amerkarim114-hab.github.io/Amer-Karim-Circuit-Solver/",
"Sig-Fig Rounder":"https://amerkarim114-hab.github.io/Amer-Karim-Sig-Fig-Rounder/",
"Linear System Solver":"https://amerkarim114-hab.github.io/Amer-Karim-Linear-System-Solver/",
"Circuit Solver (HF)":"https://amerkarim114-amer-karim-circuit-solver.static.hf.space/",
"Sig-Fig Rounder (HF)":"https://amerkarim114-amer-karim-sig-fig-rounder.static.hf.space/",
"Linear System Solver (HF)":"https://amerkarim114-amer-karim-linear-system-solver.static.hf.space/"};
const col={info:{name:"Amer Karim Study Tools Health Check",description:"Checks that each Amer Karim study tool is up, answers fast and carries its branding. Unofficial student tooling.",schema:"https://schema.getpostman.com/json/collection/v2.1.0/collection.json"},
item:Object.entries(urls).map(([n,u])=>({name:n,event:[{listen:"test",script:{type:"text/javascript",exec:[
"pm.test('status is 200', function(){ pm.response.to.have.status(200); });",
"pm.test('responds under 3000 ms', function(){ pm.expect(pm.response.responseTime).to.be.below(3000); });",
"pm.test('is an HTML page with Amer Karim', function(){ pm.expect(pm.response.text()).to.include('Amer Karim'); });"]}}],
request:{method:"GET",header:[],url:u}}))};
require('fs').writeFileSync('amer-karim-study-tools-health.postman_collection.json',JSON.stringify(col,null,2));
