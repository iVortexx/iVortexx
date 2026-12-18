import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import sharp from "sharp";
import * as simpleIcons from "simple-icons";
import subsetFont from "subset-font";

const config = JSON.parse(await readFile("profile/config.json", "utf8"));
let data;
try { data = JSON.parse(await readFile("profile/data/github.json", "utf8")); }
catch {
  data = { sample: true, followers: 128, repos: 24, stars: 96, commits: 1240, pullRequests: 87, issues: 34,
    languages: [{name:"TypeScript",size:52000},{name:"Python",size:26000},{name:"CSS",size:12000},{name:"JavaScript",size:10000}],
    contributions: { total: 640, currentStreak: 5, longestStreak: 21, longestStart: null, longestEnd: null,
      days: Array.from({length:371},(_,i)=>{const d=new Date(Date.now()-(370-i)*864e5);const c=(i*7)%11===0?0:(i*13)%9;return{date:d.toISOString().slice(0,10),count:c,level:Math.min(4,Math.ceil(c/3))};}) } };
}
const fontBuf = await readFile("profile/fonts/JetBrainsMono.ttf");
const fontCache = new Map();
async function fontFace(text) {
  const chars = [...new Set(text)].sort().join("");
  if (!fontCache.has(chars)) {
    const subset = await subsetFont(fontBuf, chars, { targetFormat: "woff2" });
    fontCache.set(chars, `@font-face{font-family:'JetBrains Mono';src:url(data:font/woff2;base64,${subset.toString("base64")}) format('woff2');font-weight:400 800;}`);
  }
  return fontCache.get(chars);
}

const THEMES = {
  light: { card:"#F7F7F8", border:"#E4E4E7", text:"#121214", sub:"#6B6B74",
    squares:["#E6F7FC","#BDEFFB","#5FD8F5","#00B4DB","#0088AA"] },
  dark: { card:"#0A0A0E", border:"#26262A", text:"#F2F2F2", sub:"#B4B4B4",
    squares:["#16161C","#0B3D4D","#00708F","#00A8CC","#00D4FF"] },
};
const esc = (s) => String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const DUR = 12;
function css(theme, extra="") {
  return `
  text{font-family:'JetBrains Mono',monospace;fill:${theme.text}}
  .sub{fill:${theme.sub}} .accent{fill:${theme.squares[3]}}
  .pop{opacity:1;transform-box:fill-box;transform-origin:center;animation:pop ${DUR}s ease-in-out infinite;animation-delay:var(--d,0s)}
  .fade{opacity:1;animation:fade ${DUR}s ease-in-out infinite;animation-delay:var(--d,0s)}
  .flip{opacity:1;transform-box:fill-box;transform-origin:center;animation:flip ${DUR}s ease-in-out infinite;animation-delay:var(--d,0s)}
  .drop{opacity:1;transform-box:fill-box;animation:drop ${DUR}s ease-in-out infinite;animation-delay:var(--d,0s)}
  @keyframes pop{0%{opacity:0;transform:scale(.3)}5%{opacity:1;transform:scale(1.15)}8%{transform:scale(1)}90%{opacity:1;transform:scale(1)}97%,100%{opacity:0;transform:scale(.6)}}
  @keyframes fade{0%{opacity:0}6%{opacity:1}90%{opacity:1}97%,100%{opacity:0}}
  @keyframes flip{0%{opacity:0;transform:rotateY(90deg) scale(.8)}7%{opacity:1;transform:rotateY(0) scale(1)}90%{opacity:1}97%,100%{opacity:0;transform:rotateY(-70deg)}}
  @keyframes drop{0%{opacity:0;transform:translateY(-46px)}7%{opacity:1;transform:translateY(0)}90%{opacity:1;transform:translateY(0)}97%,100%{opacity:0;transform:translateY(14px)}}
  @media (prefers-reduced-motion: reduce){*{animation:none!important;opacity:1!important;transform:none!important}}
  ${extra}`;
}
async function svg(w,h,themeName,body,textForFont,extraCss="") {
  const theme = THEMES[themeName];
  const face = await fontFace(textForFont + "0123456789@|·—→✓%$()[]{}<>-_/.:,+*#'\" ");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img">
<style>${face}${css(theme,extraCss)}</style>
<rect x="1" y="1" width="${w-2}" height="${h-2}" rx="22" fill="${theme.card}" stroke="${theme.border}" stroke-width="2"/>
${body}
</svg>`;
}
const sampleLabel = (theme,x,y) => data.sample ? `<text x="${x}" y="${y}" font-size="15" class="sub">Sample data</text>` : "";
const sq = (x,y,s,fill,delay,cls="pop",rx=3) =>
  `<rect class="${cls}" style="--d:${delay.toFixed(2)}s" x="${x}" y="${y}" width="${s}" height="${s}" rx="${rx}" fill="${fill}"/>`;

// ---------- Header ----------
const GLYPHS = {
  M:["10001","11011","10101","10101","10001","10001","10001"],
  O:["01110","10001","10001","10001","10001","10001","01110"],
  H:["10001","10001","10001","11111","10001","10001","10001"],
  A:["01110","10001","10001","11111","10001","10001","10001"],
  E:["11111","10000","10000","11110","10000","10000","11111"],
  D:["11110","10001","10001","10001","10001","10001","11110"],
  N:["10001","11001","10101","10011","10001","10001","10001"],
  Y:["10001","10001","01010","00100","00100","00100","00100"],
  V:["10001","10001","10001","10001","10001","01010","00100"],
  R:["11110","10001","10001","11110","10100","10010","10001"],
  T:["11111","00100","00100","00100","00100","00100","00100"],
  X:["10001","01010","00100","00100","00100","01010","10001"],
  " ":["00000","00000","00000","00000","00000","00000","00000"],
};
let seed = 42; const rnd = () => (seed = (seed*1103515245+12345)%2147483648) / 2147483648;
async function header(themeName) {
  const theme = THEMES[themeName];
  let body = "";
  const name = config.shortName.toUpperCase();
  const s = 20, g = 4, ny = 64;
  const cols = name.length*6-1;
  const nameW = cols*(s+g)-g;
  const nx = (1280-nameW)/2;
  seed = 42;
  for (let r=0;r<7;r++) for (let c=0;c<cols;c++) {
    const letter = name[Math.floor(c/6)], lc = c%6;
    const on = lc<5 && (GLYPHS[letter]||GLYPHS[" "])[r][lc]==="1";
    const fill = on ? theme.squares[3] : theme.squares[0];
    body += sq(nx+c*(s+g), ny+r*(s+g), s, fill, on ? 0.3+c*0.045 : rnd()*0.4, "pop", 4);
  }
  body += `<defs><linearGradient id="sweep" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".28"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
  <rect class="sweep" opacity="0" x="${nx-160}" y="${ny-14}" width="150" height="${7*(s+g)+24}" fill="url(#sweep)"/>`;
  const roleLines = config.role.split("|").map((t)=>t.trim());
  body += `<text class="fade" style="--d:1.2s" x="640" y="292" font-size="30" font-weight="700" text-anchor="middle">${esc(roleLines[0])}</text>`;
  if (roleLines[1]) body += `<text class="fade sub" style="--d:1.4s" x="640" y="338" font-size="24" text-anchor="middle">${esc(roleLines[1])}</text>`;
  body += `<text class="fade sub" style="--d:1.6s" x="640" y="384" font-size="22" text-anchor="middle">@${esc(config.username)} · ${esc(config.location)}</text>`;
  const extra = `.sweep{animation:sweep ${DUR}s ease-in-out infinite}@keyframes sweep{0%,18%{transform:translateX(0);opacity:0}24%{opacity:1}42%,100%{transform:translateX(${nameW+220}px);opacity:0}}`;
  return svg(1280,420,themeName,body,config.role+config.username+config.location,extra);
}

// ---------- About ----------
async function about(themeName) {
  const theme = THEMES[themeName];
  let body = `<text x="52" y="62" font-size="25" font-weight="700">$ git log --graph --oneline</text>`;
  const x = 84, y0 = 118, dy = 56;
  body += `<line class="drawline" x1="${x}" y1="${y0-8}" x2="${x}" y2="${y0+dy*3+8}" stroke="${theme.squares[3]}" stroke-width="4" stroke-linecap="round"/>`;
  let delay = 0.35;
  config.about.forEach((a,i)=>{
    const y = y0+i*dy;
    const hash = createHash("sha1").update(a.message).digest("hex").slice(0,7);
    const lineText = `${hash}${i===0?" (HEAD -> main)":""} ${a.message} · ${a.date}`;
    const chars = lineText.length;
    const typeDur = Math.max(0.7, chars*0.028);
    const w = chars*14.6+20;
    body += `<defs><clipPath id="type${i}"><rect x="${x+40}" y="${y-26}" width="${w}" height="42"><animate attributeName="width" begin="0s" dur="${(delay+typeDur).toFixed(2)}s" fill="freeze" calcMode="discrete" values="0;${Array.from({length:chars+1},(_,k)=>Math.round(w*k/chars)).join(";")}" keyTimes="0;${Array.from({length:chars+1},(_,k)=>((delay+typeDur*k/chars)/(delay+typeDur)).toFixed(4)).join(";")}"/></rect></clipPath></defs>`;
    body += `<circle class="rt-pop" style="--d:${delay.toFixed(2)}s" cx="${x}" cy="${y}" r="11" fill="${theme.card}" stroke="${theme.squares[3]}" stroke-width="5"/>`;
    body += `<g clip-path="url(#type${i})"><text x="${x+42}" y="${y+8}" font-size="24"><tspan class="accent" font-weight="700">${hash}</tspan>${i===0?` <tspan class="sub">(HEAD -&gt; main)</tspan>`:""} <tspan>${esc(a.message)}</tspan> <tspan class="sub">· ${esc(a.date)}</tspan></text></g>`;
    body += `<rect x="${x+42}" y="${y-17}" width="13" height="26" fill="${theme.squares[3]}" opacity="0"><animate attributeName="x" from="${x+42}" to="${x+42+w}" begin="${delay.toFixed(2)}s" dur="${typeDur.toFixed(2)}s" fill="freeze"/><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.02;0.92;1" begin="${delay.toFixed(2)}s" dur="${typeDur.toFixed(2)}s" fill="freeze"/></rect>`;
    delay += typeDur + 0.35;
  });
  const len = dy*3+16;
  const extra = `.drawline{stroke-dasharray:${len};stroke-dashoffset:0;animation:draw 2.6s ease-out .2s both}
  @keyframes draw{from{stroke-dashoffset:${len}}to{stroke-dashoffset:0}}
  .rt-pop{opacity:1;transform-box:fill-box;transform-origin:center;animation:rtpop .5s ease-out both;animation-delay:var(--d,0s)}
  @keyframes rtpop{0%{opacity:0;transform:scale(.3)}70%{opacity:1;transform:scale(1.3)}100%{opacity:1;transform:scale(1)}}
  .rt-fade{opacity:1;animation:rtfade .6s ease-out both;animation-delay:var(--d,0s)}
  @keyframes rtfade{from{opacity:0;transform:translateX(-14px)}to{opacity:1;transform:translateX(0)}}
  .typeclip{transform-box:fill-box;transform-origin:left center;animation:type var(--td,1s) steps(40) both;animation-delay:var(--d,0s)}
  @keyframes type{from{transform:scaleX(0)}to{transform:scaleX(1)}}
  .cursor{opacity:0;animation:cursor var(--td,1s) steps(40) both, blink .5s step-end infinite;animation-delay:var(--d,0s),var(--d,0s)}
  @keyframes cursor{0%{opacity:1;transform:translateX(0)}92%{opacity:1}100%{opacity:0;transform:translateX(var(--tw,600px))}}
  @keyframes blink{0%,100%{fill-opacity:1}50%{fill-opacity:.15}}`;
  return svg(1280,340,themeName,body,"git log graph oneline HEAD main"+config.about.map(a=>a.message+a.date).join(""),extra);
}

// ---------- Stack ----------
const ICON_KEYS = {"Python":"siPython","JavaScript":"siJavascript","TypeScript":"siTypescript","React":"siReact",
 "Next.js":"siNextdotjs","Tailwind CSS":"siTailwindcss","Node.js":"siNodedotjs","Electron":"siElectron",
 "Discord.js":"siDiscord","MongoDB":"siMongodb","Firebase":"siFirebase","Supabase":"siSupabase","Git":"siGit",
 "Vercel":"siVercel","pandas":"siPandas","scikit-learn":"siScikitlearn","GitHub":"siGithub","LinkedIn":"siLinkedin"};
const avatarB64 = (await readFile(config.photo)).toString("base64");
const linkedinB64 = (await readFile("profile/linkedin.png")).toString("base64");
const mostaqlB64 = (await readFile("profile/mostaql.png")).toString("base64");
function iconPath(name, x, y, size, themeName) {
  if (name === "Avatar")
    return `<defs><clipPath id="avclip"><rect x="${x}" y="${y}" width="${size}" height="${size}" rx="12"/></clipPath></defs><image href="data:image/jpeg;base64,${avatarB64}" x="${x}" y="${y}" width="${size}" height="${size}" clip-path="url(#avclip)" preserveAspectRatio="xMidYMid slice"/>`;
  if (name === "LinkedIn" || name === "Mostaql") {
    const b64 = name === "LinkedIn" ? linkedinB64 : mostaqlB64;
    const cid = name.toLowerCase() + "clip";
    return `<defs><clipPath id="${cid}"><rect x="${x}" y="${y}" width="${size}" height="${size}" rx="12"/></clipPath></defs><image href="data:image/png;base64,${b64}" x="${x}" y="${y}" width="${size}" height="${size}" clip-path="url(#${cid})" preserveAspectRatio="xMidYMid slice"/>`;
  }
  const icon = simpleIcons[ICON_KEYS[name]];
  if (!icon) return `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="10" fill="none" stroke="${THEMES[themeName].squares[3]}" stroke-width="3"/><text x="${x+size/2}" y="${y+size/2+9}" font-size="26" font-weight="700" text-anchor="middle">${esc(name[0])}</text>`;
  let fill = "#"+icon.hex;
  if (themeName==="dark" && ["#000000","#181717","#191970"].includes(fill)) fill = "#FBF3EC";
  if (themeName==="light" && fill==="#FFFFFF") fill = "#1E0B0C";
  const sc = size/24;
  return `<path transform="translate(${x} ${y}) scale(${sc})" d="${icon.path}" fill="${fill}"/>`;
}
async function stack(themeName) {
  const theme = THEMES[themeName];
  let body = `<text x="52" y="62" font-size="25" font-weight="700">Stack</text>`;
  config.stack.slice(0,16).forEach((name,i)=>{
    const col=i%8,row=Math.floor(i/8),x=52+col*148,y=92+row*132;
    body += `<g>
      <rect x="${x}" y="${y}" width="132" height="116" rx="18" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="2"/>
      ${iconPath(name,x+42,y+16,48,themeName)}
      <text x="${x+66}" y="${y+96}" font-size="16.5" text-anchor="middle">${esc(name)}</text></g>`;
  });
  return svg(1280,380,themeName,body,"Stack"+config.stack.join(""));
}

// ---------- Stats ----------
async function stats(themeName) {
  const theme = THEMES[themeName];
  const items = [["Commits",data.commits],["PRs",data.pullRequests],["Issues",data.issues],["Stars",data.stars],["Repos",data.repos]];
  let body = `<text x="40" y="58" font-size="25" font-weight="700">GitHub stats</text>${sampleLabel(theme,470,58)}`;
  items.forEach(([label,val],i)=>{
    const x=56+i*112, base=306, blocks=Math.max(1,Math.round(1+Math.log10(val+1)*2.6));
    for (let b=0;b<blocks;b++)
      body += sq(x, base-(b+1)*22, 20, theme.squares[Math.min(4,1+Math.floor(b/3))], 0.2+i*0.18+b*0.09, "drop", 5);
    body += `<text class="fade" style="--d:${(0.5+i*0.18).toFixed(2)}s" x="${x+11}" y="${base-blocks*22-16}" font-size="25" font-weight="700" text-anchor="middle">${val.toLocaleString("en-US")}</text>`;
    body += `<text x="${x+11}" y="${base+34}" font-size="17" class="sub" text-anchor="middle">${label}</text>`;
  });
  return svg(630,380,themeName,body,"GitHub stats Commits PRs Issues Stars Repos Sample data"+items.map(i=>i[1]).join(""));
}

// ---------- Languages ----------
async function languages(themeName) {
  const theme = THEMES[themeName];
  const total = data.languages.reduce((a,l)=>a+l.size,0) || 1;
  let parts = data.languages.slice(0,5).map(l=>({name:l.name,pct:Math.round(l.size/total*100)}));
  let diff = 100 - parts.reduce((a,p)=>a+p.pct,0); if (parts[0]) parts[0].pct += diff;
  const fills = [theme.squares[4],theme.squares[3],theme.squares[2],theme.squares[1],theme.squares[0]];
  let body = `<text x="40" y="58" font-size="25" font-weight="700">Languages</text>${sampleLabel(theme,460,58)}`;
  let idx=0;
  parts.forEach((p,pi)=>{
    for (let k=0;k<p.pct;k++,idx++) {
      const x=44+(idx%10)*34, y=88+Math.floor(idx/10)*27;
      body += sq(x,y,26,fills[pi],0.15+idx*0.022,"pop",6);
    }
  });
  parts.forEach((p,pi)=>{
    const y=112+pi*46;
    body += sq(412,y-20,22,fills[pi],0.4+pi*0.2,"pop",5);
    body += `<text class="fade" style="--d:${(0.5+pi*0.2).toFixed(2)}s" x="444" y="${y}" font-size="16.5">${esc(p.name.replace("Jupyter Notebook","Jupyter"))} ${p.pct}%</text>`;
  });
  return svg(630,380,themeName,body,"Languages Sample data"+parts.map(p=>p.name+p.pct+"%").join(""));
}

// ---------- Streak ----------
async function streak(themeName) {
  const theme = THEMES[themeName];
  const days = data.contributions.days;
  const longestSet = new Set();
  if (data.contributions.longestStart) {
    let on=false;
    for (const d of days) { if (d.date===data.contributions.longestStart) on=true; if (on) longestSet.add(d.date); if (d.date===data.contributions.longestEnd) break; }
  }
  let body = `<text x="52" y="62" font-size="25" font-weight="700">Contributions</text>${sampleLabel(theme,1050,62)}`;
  const cell=13,gap=3.4,ox=52,oy=96;
  const first = new Date(days[0].date+"T00:00:00Z"); const startOffset = first.getUTCDay();
  let li=0;
  days.forEach((d,i)=>{
    const pos=i+startOffset, col=Math.floor(pos/7), row=pos%7;
    const isLong = longestSet.has(d.date);
    const delay = isLong ? 2.2+(li++)*0.35 : 0.1+col*0.02;
    body += `<rect class="${isLong?"glow":"pop"}" style="--d:${delay.toFixed(2)}s" x="${ox+col*(cell+gap)}" y="${oy+row*(cell+gap)}" width="${cell}" height="${cell}" rx="3" fill="${theme.squares[d.level]}"${isLong?` stroke="${theme.text}" stroke-width="1.6"`:""}/>`;
  });
  const sx=950;
  const rows=[[data.contributions.total,"total contributions"],
    [data.contributions.currentStreak,"current streak"],
    [data.contributions.longestStreak,"longest streak"]];
  rows.forEach(([v,l],i)=>{
    const y=130+i*86;
    body += `<text class="fade" style="--d:${(0.6+i*0.3).toFixed(2)}s" x="${sx}" y="${y}" font-size="44" font-weight="700">${v}</text>
             <text x="${sx}" y="${y+30}" font-size="18" class="sub">${l}</text>`;
  });
  if (data.contributions.longestStart)
    body += `<text class="fade sub" style="--d:1.6s" x="${sx}" y="352" font-size="16">${data.contributions.longestStart} → ${data.contributions.longestEnd}</text>`;
  const extra = `.glow{opacity:1;transform-box:fill-box;transform-origin:center;animation:glow ${DUR}s ease-in-out infinite;animation-delay:var(--d,0s)}
  @keyframes glow{0%,14%{opacity:.35;transform:scale(.7)}20%,90%{opacity:1;transform:scale(1.25)}97%,100%{opacity:.35;transform:scale(.7)}}`;
  return svg(1280,380,themeName,body,"Contributions total current streak longest Sample data"+rows.map(r=>r[0]).join("")+(data.contributions.longestStart||"")+(data.contributions.longestEnd||""),extra);
}

// ---------- Projects ----------
async function projectsHeading(themeName) {
  let body = `<text x="52" y="70" font-size="30" font-weight="700">Projects</text>`;
  for (let i=0;i<12;i++) body += sq(300+i*34,44,24,THEMES[themeName].squares[i%5],0.15+i*0.09,"pop",6);
  return svg(1280,110,themeName,body,"Projects");
}
function wrapText(s,max) {
  const words=s.split(" "),lines=[];let line="";
  for (const w of words){ if ((line+" "+w).trim().length>max){lines.push(line.trim());line=w;} else line+=" "+w; }
  if (line.trim()) lines.push(line.trim()); return lines.slice(0,3);
}
async function project(themeName,p,i) {
  const theme=THEMES[themeName];
  let body=`<text class="fade" style="--d:.2s" x="40" y="62" font-size="29" font-weight="700">${esc(p.name)}</text>`;
  wrapText(p.description,44).forEach((ln,j)=>{
    body+=`<text class="fade sub" style="--d:${(0.45+j*0.2).toFixed(2)}s" x="40" y="${104+j*30}" font-size="19">${esc(ln)}</text>`;
  });
  body+=`<circle class="pop" style="--d:1.1s" cx="50" cy="196" r="9" fill="${theme.squares[3]}"/>
         <text x="70" y="203" font-size="18">${esc(p.language)}</text>`;
  let x=238;
  p.tags.forEach((t,j)=>{
    const w=t.length*9.5+26;
    body+=`<g class="flip" style="--d:${(1.2+j*0.18).toFixed(2)}s"><rect x="${x}" y="178" width="${w}" height="36" rx="18" fill="${theme.squares[0]}" stroke="${theme.border}"/>
           <text x="${x+w/2}" y="202" font-size="16" text-anchor="middle">${esc(t)}</text></g>`;
    x+=w+14;
  });
  return svg(630,240,themeName,body,p.name+p.description+p.language+p.tags.join(""));
}

// ---------- Links ----------
async function linkCard(themeName,l,i) {
  const theme=THEMES[themeName];
  const body=`<g>${iconPath(l.icon,34,33,44,themeName)}
    <text x="96" y="66" font-size="23" font-weight="700">${esc(l.label)}</text></g>`;
  return svg(300,110,themeName,body,l.label);
}

// ---------- Footer ----------
async function footer(themeName) {
  const theme=THEMES[themeName];
  let body=`<text x="52" y="66" font-size="26" font-weight="700">$ git push origin main</text>`;
  for (let i=0;i<36;i++) body+=sq(52+i*30,92,22,theme.squares[Math.min(4,1+Math.floor(i/10))],0.3+i*0.07,"pop",5);
  body+=`<text class="fade accent" style="--d:3.1s" x="52" y="162" font-size="23" font-weight="700">Everything up-to-date ✓</text>`;
  return svg(1280,190,themeName,body,"git push origin main Everything up-to-date");
}

// ---------- Build ----------
await mkdir("profile/cards",{recursive:true});
const cards=[];
async function add(name,fn,...args){
  for (const theme of ["dark","light"]) {
    const out=await fn(theme,...args);
    await writeFile(`profile/cards/${name}-${theme}.svg`,out);
  }
  cards.push(name);
}
await add("header",header);
await add("about",about);
await add("stack",stack);
await add("stats",stats);
await add("languages",languages);
await add("streak",streak);
await add("projects-heading",projectsHeading);
for (let i=0;i<config.projects.length;i++) await add(`project-${i+1}`,project,config.projects[i],i);
for (let i=0;i<config.links.length;i++) await add(`link-${i+1}`,linkCard,config.links[i],i);
await add("footer",footer);

const pic=(name,alt,width)=>`<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg"><img alt="${esc(alt)}" src="profile/cards/${name}-dark.svg" width="${width}"></picture>`;
const readme=[
 pic("header",`${config.name} — ${config.role}`,"100%"),
 pic("about","About, as a git log","100%"),
 pic("stack","Tech stack","100%"),
 `${pic("stats","GitHub stats","49%")} ${pic("languages","Top languages","49%")}`,
 pic("streak","Contribution graph and streaks","100%"),
 pic("projects-heading","Projects","100%"),
 `<a href="${config.projects[0].link}">${pic("project-1",config.projects[0].name,"49%")}</a> <a href="${config.projects[1].link}">${pic("project-2",config.projects[1].name,"49%")}</a>`,
 `<a href="${config.projects[2].link}">${pic("project-3",config.projects[2].name,"49%")}</a> <a href="${config.projects[3].link}">${pic("project-4",config.projects[3].name,"49%")}</a>`,
 config.links.map((l,i)=>`<a href="${l.url}">${pic(`link-${i+1}`,l.label,"23%")}</a>`).join(" "),
 pic("footer","git push origin main — Everything up-to-date","100%"),
].join("\n\n")+"\n";
await writeFile("README.md",readme);

const preview=`<!doctype html><meta charset="utf-8"><title>Profile README preview</title>
<style>body{margin:0;font-family:monospace}section{padding:32px}section.dark{background:#0d1117}section.light{background:#fff}
.wrap{max-width:1012px;margin:auto}img{max-width:100%}h2{color:#888}</style>
${["dark","light"].map(t=>`<section class="${t}"><div class="wrap"><h2>${t}</h2>${cards.map(c=>`<img src="profile/cards/${c}-${t}.svg" style="width:${c.startsWith("link")?"23%":(c==="stats"||c==="languages"||c.startsWith("project-"))?"49%":"100%"}">`).join("\n")}</div></section>`).join("\n")}`;
await writeFile("preview.html",preview);
console.log(`Rendered ${cards.length*2} cards (${cards.length} dark + ${cards.length} light)${data.sample?" with SAMPLE data":" with real data"}.`);
