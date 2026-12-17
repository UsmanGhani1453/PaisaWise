import fs from 'node:fs/promises';
import path from 'node:path';
import { Presentation, PresentationFile } from '@oai/artifact-tool';
import { pathToFileURL } from 'node:url';

const workspaceDir = 'C:/PaisaWise';
const buildDir = path.join(workspaceDir, '.codex/presentation-build');
const draftPath = path.join(buildDir, 'paisawise-proposal-draft.pptx');
const finalPath = path.join(workspaceDir, 'deliverables/PaisaWise_Project_Proposal.pptx');
const outDir = path.dirname(finalPath);
const W = 1280, H = 720;
const C = {
  ink: '#12233F', navy: '#0B1530', muted: '#64748B', mint: '#22B889', mintPale: '#DDF7EC',
  paper: '#F5F8F6', white: '#FFFFFF', line: '#DCE5E1', blue: '#5277D8', bluePale: '#E8EEFF',
  gold: '#E4AD3A', goldPale: '#FFF3D6', coral: '#E77967', coralPale: '#FCEAE6', dark2: '#182A4E',
};
const FONT = 'Arial';
const p = Presentation.create({ slideSize: { width: W, height: H } });

function shape(slide, name, geometry, x, y, w, h, fill='none', lineFill='none', lineWidth=0) {
  return slide.shapes.add({ name, geometry, position:{left:x,top:y,width:w,height:h}, fill,
    line:{style:'solid',fill:lineFill,width:lineWidth} });
}
function text(slide, name, content, x, y, w, h, size, color=C.ink, bold=false, opts={}) {
  const s=shape(slide,name,'textbox',x,y,w,h,opts.fill??'none',opts.lineFill??'none',opts.lineWidth??0);
  s.text=content;
  s.text.style={fontSize:`${size}pt`,typeface:FONT,color,bold,alignment:opts.align??'left',
    verticalAlignment:opts.valign??'top',wrap:'square',autoFit:'shrinkText',insets:opts.insets??0,
    ...(opts.italic?{italic:true}:{})};
  return s;
}
function addFooter(slide,n,dark=false){
  const color=dark?'#AAB7CB':'#7B8797';
  text(slide,`Footer brand ${n}`,'PAISAWISE  /  PROJECT PROPOSAL',70,674,540,18,9,color,true);
  text(slide,`Slide number ${n}`,String(n).padStart(2,'0'),1170,670,40,20,10,color,true,{align:'right'});
}
function addHeader(slide,kicker,title,subtitle,n){
  slide.background.fill=C.paper;
  text(slide,`Section ${n}`,kicker.toUpperCase(),70,38,900,22,10,C.mint,true);
  text(slide,`Title ${n}`,title,70,70,1140,52,31,C.navy,true);
  text(slide,`Subtitle ${n}`,subtitle,72,129,1100,40,16,C.muted,false);
  shape(slide,`Accent ${n}`,'rect',70,180,36,4,C.mint);
  addFooter(slide,n);
}
function card(slide,name,x,y,w,h,fill=C.white){
  return shape(slide,name,'roundRect',x,y,w,h,fill,C.line,1);
}
function label(slide,name,value,x,y,w,color=C.mint){
  text(slide,name,value.toUpperCase(),x,y,w,20,10,color,true);
}

// 1. Cover
{
 const s=p.slides.add(); s.background.fill=C.navy;
 shape(s,'Cover accent','rect',0,0,14,H,C.mint);
 text(s,'Cover eyebrow','WEB DEVELOPMENT & DESIGN  /  PROJECT PROPOSAL',78,86,580,24,11,'#64D8B1',true);
 text(s,'Cover title','PaisaWise',74,137,600,80,52,C.white,true);
 text(s,'Cover subtitle','Personal finance management\nfor everyday decisions',80,232,560,102,27,'#D7E0EC',false);
 text(s,'Cover supporting copy','A practical web platform for tracking money, planning budgets, and understanding spending.',82,368,500,76,17,'#AEBBD0',false);
 shape(s,'Cover visual panel','roundRect',700,82,500,500,C.dark2,'#2E4165',1);
 // Editable dashboard illustration
 shape(s,'Illustration screen','roundRect',758,130,385,303,'#F8FAFC','#F8FAFC',1);
 shape(s,'Screen header stripe','rect',758,130,385,49,'#EAF1F1');
 text(s,'UI logo','PW',779,143,44,24,13,C.navy,true);
 text(s,'UI month','MONTHLY OVERVIEW',833,144,210,21,10,C.muted,true);
 text(s,'UI balance','PKR 82,450',786,198,235,40,24,C.navy,true);
 text(s,'UI balance caption','Available balance',788,239,205,21,11,C.muted,false);
 shape(s,'Chart baseline','rect',790,369,310,2,'#DDE5EB');
 const heights=[62,105,79,133,96];
 heights.forEach((h,i)=>shape(s,`Spending bar ${i+1}`,'roundRect',812+i*52,369-h,28,h,i===4?C.mint:'#9BE5C9','none',0));
 shape(s,'Summary tile','roundRect',790,385,170,76,'#DDF7EC','none',0);
 text(s,'Summary tile text','BUDGET\nOn track',806,397,140,52,13,C.ink,true);
 shape(s,'Goal tile','roundRect',980,385,135,76,'#FFF3D6','none',0);
 text(s,'Goal tile text','SAVING GOAL\n68% complete',993,397,112,52,12,C.ink,true);
 shape(s,'Floating coin 1','ellipse',1070,461,64,64,C.gold,'none',0);
 text(s,'Coin mark','₨',1083,472,36,36,23,C.navy,true,{align:'center'});
 shape(s,'Floating coin 2','ellipse',720,471,42,42,C.mint,'none',0);
 text(s,'Cover status','PROPOSAL  •  2026',82,625,420,24,11,'#AEBBD0',true);
 text(s,'Cover group note','Prepared by: [Group name / members]',82,650,520,22,12,'#AEBBD0',false);
 s.speakerNotes.text='Introduce PaisaWise as the group’s web development and design project proposal. The dashboard artwork is an editable concept illustration, not a screenshot of a live production service. Replace the group name and member details before presenting. Source: project repository README.md and frontend/src/App.tsx.';
}

// 2. Introduction and overview
{
 const s=p.slides.add(); addHeader(s,'01  /  Introduction','One place to see where your money goes','PaisaWise combines everyday transaction records with simple planning tools.',2);
 card(s,'Overview panel',70,218,530,390,C.white);
 label(s,'Overview label','Project overview',98,245,C.mint);
 text(s,'Overview statement','A personal finance web app that turns recorded transactions into a clear monthly picture.',98,281,460,104,25,C.navy,true);
 text(s,'Overview body','People can record income and expenses, track category totals, set monthly budgets, and follow saving goals.',98,408,450,70,17,C.muted,false);
 shape(s,'Overview divider','rect',98,512,466,1,C.line);
 text(s,'Overview implementation note','Designed around a React dashboard and a FastAPI service backed by MongoDB.',98,532,460,50,15,C.ink,false);
 card(s,'Problem panel',634,218,576,390,'#EAF3EF');
 label(s,'Problem label','The problem',665,245,C.blue);
 text(s,'Problem statement','Money activity can be hard to understand when records are scattered or totals are calculated by hand.',665,281,495,113,24,C.navy,true);
 const items=[['01','Expenses are easy to forget'],['02','Monthly category spending is unclear'],['03','Budgets and savings goals are hard to review together']];
 items.forEach((it,i)=>{
   const y=420+i*49; shape(s,`Problem number bg ${i}`,'ellipse',666,y,30,30,C.white,'none',0);
   text(s,`Problem number ${i}`,it[0],671,y+7,21,16,9,C.mint,true,{align:'center'});
   text(s,`Problem item ${i}`,it[1],710,y+3,440,29,15,C.ink,false);
 });
 s.speakerNotes.text='Explain the intended user problem: without one organized record, a person may miss patterns and have trouble comparing actual expenses with plans. This is the project motivation, not a measured market statistic. Source: PaisaWise project brief in README.md and implemented dashboard scope in frontend/src/App.tsx.';
}

// 3. Objectives
{
 const s=p.slides.add(); addHeader(s,'02  /  Project objectives','Make personal finance easier to review and plan','The objectives focus on practical tasks the proposed system can support.',3);
 const objectives=[
  {n:'01',title:'Record activity',body:'Let a user add, edit, search, and remove income and expense transactions.',color:C.mint,pale:C.mintPale},
  {n:'02',title:'Understand spending',body:'Summarize monthly income, expenses, balance, category mix, and recent trends.',color:C.blue,pale:C.bluePale},
  {n:'03',title:'Plan ahead',body:'Compare category spending with budgets and track progress toward savings goals.',color:C.gold,pale:C.goldPale},
  {n:'04',title:'Support better choices',body:'Offer a baseline spending estimate and an optional assistant grounded in entered data.',color:C.coral,pale:C.coralPale},
 ];
 objectives.forEach((o,i)=>{
   const col=i%2,row=Math.floor(i/2),x=70+col*582,y=218+row*190;
   card(s,`Objective card ${i}`,x,y,548,160,C.white);
   shape(s,`Objective icon ${i}`,'ellipse',x+24,y+26,46,46,o.pale,'none',0);
   text(s,`Objective number ${i}`,o.n,x+31,y+40,32,20,12,o.color,true,{align:'center'});
   text(s,`Objective title ${i}`,o.title,x+88,y+27,420,34,20,C.navy,true);
   text(s,`Objective body ${i}`,o.body,x+88,y+69,420,68,16,C.muted,false);
 });
 text(s,'Objectives footer','Success means users can keep a consistent record and interpret their own financial activity more easily.',72,602,1100,34,14,C.ink,false);
 s.speakerNotes.text='Describe the objectives as intended outcomes for the project. The repository already contains transaction CRUD, dashboards, category/trend analytics, budgets, goals, a simple forecast, and an optional AI endpoint. Source: backend/app/api/v1 and frontend/src/App.tsx.';
}

// 4. Features
{
 const s=p.slides.add(); addHeader(s,'03  /  Proposed features','A working foundation with room to grow','The current repository already implements the core flows shown here.',4);
 const cols=[
  {x:70,title:'Track',color:C.mint,pale:C.mintPale,items:['Income and expense records','Search and category filters','PKR and USD amounts','CSV transaction export']},
  {x:465,title:'Plan',color:C.blue,pale:C.bluePale,items:['Monthly category budgets','Spending alerts at 80% and over limit','Savings goals with progress','Profile and currency preferences']},
  {x:860,title:'Understand',color:C.gold,pale:C.goldPale,items:['Monthly dashboard totals','Category and trend views','Baseline spending forecast','Optional AI finance assistant']},
 ];
 cols.forEach((c,i)=>{
  card(s,`Feature column ${i}`,c.x,224,350,363,C.white);
  shape(s,`Feature header ${i}`,'rect',c.x,224,350,57,c.pale);
  text(s,`Feature title ${i}`,c.title,c.x+24,239,290,29,19,c.ink,true);
  c.items.forEach((item,j)=>{
    const y=309+j*62;
    shape(s,`Feature bullet ${i}-${j}`,'ellipse',c.x+25,y+7,13,13,c.color,'none',0);
    text(s,`Feature text ${i}-${j}`,item,c.x+51,y,270,44,15,C.ink,false);
  });
 });
 text(s,'Feature note','Forecasts are estimates. Assistant responses depend on the configured AI model service.',72,609,1100,28,13,C.muted,false);
 s.speakerNotes.text='Separate implemented capability from future scope: the listed functions exist in the current codebase, though the assistant requires an OpenAI-compatible endpoint configuration. Mention future improvements only if asked, such as recurring transactions or bank imports; those are not claimed as current features. Sources: frontend/src/App.tsx, frontend/src/lib/api.ts, backend/app/api/v1, backend/app/services/analytics.py, backend/app/services/assistant.py.';
}

// 5. Technologies
{
 const s=p.slides.add(); addHeader(s,'04  /  Technologies to be used','A modern JavaScript and Python stack','The selected tools fit an interactive web interface and a separate API backend.',5);
 const tech=[
  {y:220,name:'Frontend',stack:'HTML  •  CSS  •  TypeScript  •  React  •  Vite',desc:'Responsive dashboard, forms, charts, and navigation.',color:C.mint},
  {y:310,name:'Backend',stack:'Python  •  FastAPI  •  Pydantic',desc:'REST endpoints, request validation, authentication, and business logic.',color:C.blue},
  {y:400,name:'Database',stack:'MongoDB  •  PyMongo',desc:'Stores users, transactions, budgets, and saving goals.',color:C.gold},
  {y:490,name:'Supporting tools',stack:'JWT  •  Recharts  •  SMTP  •  OpenAI-compatible API',desc:'Session tokens, data visualization, welcome email, and optional AI answers.',color:C.coral},
 ];
 tech.forEach((t,i)=>{
  shape(s,`Technology marker ${i}`,'rect',74,t.y+7,5,57,t.color);
  text(s,`Technology name ${i}`,t.name,99,t.y,205,25,15,t.color,true);
  text(s,`Technology stack ${i}`,t.stack,318,t.y,820,31,18,C.navy,true);
  text(s,`Technology description ${i}`,t.desc,318,t.y+37,825,26,14,C.muted,false);
  if(i<tech.length-1) shape(s,`Technology divider ${i}`,'rect',98,t.y+77,1060,1,C.line);
 });
 text(s,'Technology status','MongoDB is the persistent data store. The AI provider is configurable and can also be run locally with Ollama.',74,594,1085,38,13,C.ink,false);
 s.speakerNotes.text='Explain that HTML, CSS, and TypeScript/JavaScript support the React frontend. FastAPI exposes REST APIs; MongoDB stores data. JWT protects authenticated routes. The AI connection uses an OpenAI-compatible chat-completions endpoint and is optional. Sources: frontend/package.json, backend/requirements.txt, README.md, backend/app/core/config.py.';
}

// 6. System design / workflow
{
 const s=p.slides.add(); addHeader(s,'05  /  Proposed system design','A simple flow from user input to useful feedback','The browser calls authenticated API routes; the API reads and writes each user’s records.',6);
 const steps=[
  {x:70,w:230,title:'1  User',body:'Signs in and enters a transaction, budget, or goal.',fill:C.bluePale,accent:C.blue},
  {x:340,w:250,title:'2  React app',body:'Validates form input and sends a request with a JWT.',fill:C.mintPale,accent:C.mint},
  {x:630,w:250,title:'3  FastAPI',body:'Checks the token, applies rules, and reads or writes data.',fill:C.goldPale,accent:C.gold},
  {x:920,w:290,title:'4  MongoDB + insights',body:'Stores records; API returns summaries, trends, plans, and reports.',fill:C.coralPale,accent:C.coral},
 ];
 steps.forEach((st,i)=>{
  card(s,`Workflow step ${i}`,st.x,265,st.w,192,C.white);
  shape(s,`Workflow step strip ${i}`,'rect',st.x,265,st.w,9,st.accent);
  text(s,`Workflow title ${i}`,st.title,st.x+20,297,st.w-40,34,18,C.navy,true);
  text(s,`Workflow description ${i}`,st.body,st.x+20,344,st.w-40,82,15,C.muted,false);
  if(i<steps.length-1){
    shape(s,`Workflow connector ${i}`,'rightArrow',st.x+st.w+6,335,31,30,'#A9B7C9','none',0);
  }
 });
 shape(s,'Return path line','line',1040,493,-820,0,'none','#91A1B7',2);
 shape(s,'Return path turn','line',220,493,0,-26,'none','#91A1B7',2);
 text(s,'Return path label','API returns JSON  /  dashboard updates',380,501,470,24,12,C.muted,true,{align:'center'});
 card(s,'Access control note',190,554,900,55,'#EAF3EF');
 text(s,'Access control text','Each protected request is scoped to the signed-in user.',220,571,840,25,15,C.ink,true,{align:'center'});
 s.speakerNotes.text='Walk left to right. The frontend stores the access token in browser localStorage and sends it as a Bearer token. FastAPI verifies JWTs and queries MongoDB with the user ID. The AI route sends summarized context to the configured model endpoint. Sources: backend/app/main.py, backend/app/api/v1/auth.py, backend/app/db/mongodb.py, frontend/src/lib/api.ts.';
}

// 7. Expected outcomes
{
 const s=p.slides.add(); addHeader(s,'06  /  Expected outcomes','A usable finance dashboard and a practical learning project','The proposal targets clear, demonstrable outcomes without promising financial advice.',7);
 card(s,'User outcomes',70,220,535,360,C.white);
 label(s,'User outcomes label','For users',98,247,C.mint);
 const outcomes=[
  'A single view of recorded income and expenses',
  'Category totals and monthly spending trends',
  'Budget and savings goal progress at a glance',
  'A downloadable transaction record',
 ];
 outcomes.forEach((v,i)=>{
  const y=290+i*61; shape(s,`Outcome check ${i}`,'ellipse',100,y+3,25,25,C.mintPale,'none',0);
  text(s,`Outcome checkmark ${i}`,'✓',105,y+5,16,18,12,C.mint,true,{align:'center'});
  text(s,`Outcome ${i}`,v,143,y,420,45,16,C.ink,false);
 });
 card(s,'Project outcomes',645,220,565,360,C.navy);
 label(s,'Project outcomes label','For the group',677,247,'#64D8B1');
 text(s,'Project outcomes statement','A working end-to-end web application to explain and demonstrate.',677,286,470,82,25,C.white,true);
 shape(s,'Project outcome divider','rect',677,385,495,1,'#334563');
 text(s,'Project outcome skills','The project demonstrates frontend development, API design, data modeling, authentication, and basic analytics.',677,409,475,83,16,'#D7E0EC',false);
 text(s,'Project outcome scope','Financial insights are informational. The forecast is a baseline estimate, not financial advice.',677,516,470,44,13,'#AEBBD0',false);
 s.speakerNotes.text='Frame the expected outcomes as project goals. Avoid claims about measured user savings or accuracy since no evaluation results are supplied. The current forecast implementation uses linear regression when there are at least four observed expense months and otherwise uses an average. Sources: backend/app/services/analytics.py, README.md.';
}

// 8. Team and responsibilities
{
 const s=p.slides.add(); addHeader(s,'07  /  Group members & responsibilities','Share the work across design, development, and validation','Replace the name fields with your group members before the class presentation.',8);
 const roles=[
  {name:'[Member 1 name]',role:'UI / UX and frontend',tasks:'Design screens, build React components, and connect the dashboard to API data.',accent:C.mint,pale:C.mintPale},
  {name:'[Member 2 name]',role:'Backend and authentication',tasks:'Build FastAPI routes, validate requests, and manage sign-in and access control.',accent:C.blue,pale:C.bluePale},
  {name:'[Member 3 name]',role:'Database and analytics',tasks:'Model MongoDB records and implement summaries, budgets, goals, and reports.',accent:C.gold,pale:C.goldPale},
  {name:'[Member 4 name]',role:'Testing and presentation',tasks:'Check key user flows, document setup, prepare the demo plan, and present results.',accent:C.coral,pale:C.coralPale},
 ];
 roles.forEach((r,i)=>{
  const y=217+i*96;
  shape(s,`Team row ${i}`,'roundRect',70,y,1140,78,C.white,C.line,1);
  shape(s,`Team role accent ${i}`,'rect',70,y,7,78,r.accent);
  shape(s,`Team avatar ${i}`,'ellipse',96,y+17,44,44,r.pale,'none',0);
  text(s,`Team number ${i}`,String(i+1).padStart(2,'0'),102,y+30,32,18,11,r.accent,true,{align:'center'});
  text(s,`Team member ${i}`,r.name,160,y+14,245,26,17,C.navy,true);
  text(s,`Team role ${i}`,r.role,160,y+43,260,20,12,r.accent,true);
  text(s,`Team responsibility ${i}`,r.tasks,455,y+19,705,45,14,C.muted,false);
 });
 text(s,'Team note','For a smaller group, combine roles. Each member should explain their own contribution.',72,611,1090,25,13,C.ink,false);
 s.speakerNotes.text='The repository does not identify the student group members, so these are editable placeholders with suggested responsibilities. Replace the bracketed names and adjust role assignments to match the real group. Suggested speaking split: each member introduces their own area. Source: user-provided presentation requirements and the PaisaWise codebase structure.';
}

// 9. Close / proposal scope
{
 const s=p.slides.add(); s.background.fill=C.navy;
 text(s,'Closing kicker','PAISAWISE  /  PROPOSAL SUMMARY',78,65,600,22,11,'#64D8B1',true);
 text(s,'Closing title','A practical path from\nfinancial records to insight',74,118,780,132,38,C.white,true);
 text(s,'Closing subtitle','The proposed system brings transactions, budgets, goals, and analytics into one web experience.',80,275,750,64,19,'#D7E0EC',false);
 const closeItems=[['01','Build and refine the responsive interface'],['02','Connect authenticated API routes and persistent storage'],['03','Review the key flows with the group and class']];
 closeItems.forEach((it,i)=>{
  const y=394+i*57;
  shape(s,`Closing step circle ${i}`,'ellipse',84,y,30,30,C.dark2,'#345073',1);
  text(s,`Closing step number ${i}`,it[0],89,y+8,20,15,9,'#64D8B1',true,{align:'center'});
  text(s,`Closing step ${i}`,it[1],133,y+2,650,30,16,C.white,false);
 });
 shape(s,'Q&A panel','roundRect',882,205,310,205,C.dark2,'#2E4165',1);
 text(s,'Q&A label','QUESTIONS',921,253,230,30,12,'#64D8B1',true,{align:'center'});
 text(s,'Q&A prompt','Thank you',914,300,245,54,28,C.white,true,{align:'center'});
 text(s,'Closing group line','[Group name]  /  [Class or section]',82,632,600,25,12,'#AEBBD0',false);
 addFooter(s,9,true);
 s.speakerNotes.text='Close with the project’s practical scope and invite questions. This is a proposal summary; the goal is to demonstrate a feasible web application with a working end-to-end flow. Replace the group/class placeholders before presenting. Source: project README.md and implemented API/frontend modules.';
}

await fs.mkdir(buildDir,{recursive:true});
await fs.mkdir(outDir,{recursive:true});
await (await PresentationFile.exportPptx(p)).save(draftPath);
for (let i=0;i<p.slides.items.length;i++) {
  const blob=await p.export({slide:p.slides.items[i],format:'png',scale:1});
  await fs.writeFile(path.join(buildDir,`slide-${String(i+1).padStart(2,'0')}.png`),new Uint8Array(await blob.arrayBuffer()));
}
const skillDir='C:/Users/Usman/.codex/plugins/cache/openai-primary-runtime/presentations/26.1130.11929/skills/Presentations';
const {finalizePresentation}=await import(pathToFileURL(path.join(skillDir,'container_tools/artifact_tool_utils.mjs')).href);
const result=await finalizePresentation({
 workspaceDir,candidatePath:draftPath,finalPath,
 pythonExecutable:'C:/Users/Usman/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe',
 integrityValidatorPath:path.join(skillDir,'container_tools/inspect_presentation_package_integrity.py'),
 layoutValidatorPath:path.join(skillDir,'container_tools/inspect_presentation_layout_geometry.py'),
 layoutArgs:['--expected-slide-size-emu','12192000,6858000','--validate-bullet-geometry','--cover-role','cover'],
 requestedSlideCount:9,requiredNativeTableOwnerSlides:[],requiredNativeChartOwnerSlides:[],
 fontPolicy:{basis:'design',families:[FONT]},verifyArtifactToolImport:true,
 receiptPath:path.join(buildDir,'validation.json'),
});
console.log(JSON.stringify({finalPath,draftPath,result},null,2));
