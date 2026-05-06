import{r as d,j as l,c as Z,R as Q}from"./client-B9F7oGqJ.js";let V={data:""},W=e=>{if(typeof window=="object"){let t=(e?e.querySelector("#_goober"):window._goober)||Object.assign(document.createElement("style"),{innerHTML:" ",id:"_goober"});return t.nonce=window.__nonce__,t.parentNode||(e||document.head).appendChild(t),t.firstChild}return e||V},G=/(?:([\u0080-\uFFFF\w-%@]+) *:? *([^{;]+?);|([^;}{]*?) *{)|(}\s*)/g,X=/\/\*[^]*?\*\/|  +/g,_=/\n+/g,w=(e,t)=>{let a="",r="",o="";for(let i in e){let s=e[i];i[0]=="@"?i[1]=="i"?a=i+" "+s+";":r+=i[1]=="f"?w(s,i):i+"{"+w(s,i[1]=="k"?"":t)+"}":typeof s=="object"?r+=w(s,t?t.replace(/([^,])+/g,n=>i.replace(/([^,]*:\S+\([^)]*\))|([^,])+/g,c=>/&/.test(c)?c.replace(/&/g,n):n?n+" "+c:c)):i):s!=null&&(i=/^--/.test(i)?i:i.replace(/[A-Z]/g,"-$&").toLowerCase(),o+=w.p?w.p(i,s):i+":"+s+";")}return a+(t&&o?t+"{"+o+"}":o)+r},v={},B=e=>{if(typeof e=="object"){let t="";for(let a in e)t+=a+B(e[a]);return t}return e},ee=(e,t,a,r,o)=>{let i=B(e),s=v[i]||(v[i]=(c=>{let m=0,p=11;for(;m<c.length;)p=101*p+c.charCodeAt(m++)>>>0;return"go"+p})(i));if(!v[s]){let c=i!==e?e:(m=>{let p,u,f=[{}];for(;p=G.exec(m.replace(X,""));)p[4]?f.shift():p[3]?(u=p[3].replace(_," ").trim(),f.unshift(f[0][u]=f[0][u]||{})):f[0][p[1]]=p[2].replace(_," ").trim();return f[0]})(e);v[s]=w(o?{["@keyframes "+s]:c}:c,a?"":"."+s)}let n=a&&v.g?v.g:null;return a&&(v.g=v[s]),((c,m,p,u)=>{u?m.data=m.data.replace(u,c):m.data.indexOf(c)===-1&&(m.data=p?c+m.data:m.data+c)})(v[s],t,r,n),s},te=(e,t,a)=>e.reduce((r,o,i)=>{let s=t[i];if(s&&s.call){let n=s(a),c=n&&n.props&&n.props.className||/^go/.test(n)&&n;s=c?"."+c:n&&typeof n=="object"?n.props?"":w(n,""):n===!1?"":n}return r+o+(s??"")},"");function T(e){let t=this||{},a=e.call?e(t.p):e;return ee(a.unshift?a.raw?te(a,[].slice.call(arguments,1),t.p):a.reduce((r,o)=>Object.assign(r,o&&o.call?o(t.p):o),{}):a,W(t.target),t.g,t.o,t.k)}let H,R,z;T.bind({g:1});let j=T.bind({k:1});function ae(e,t,a,r){w.p=t,H=e,R=a,z=r}function N(e,t){let a=this||{};return function(){let r=arguments;function o(i,s){let n=Object.assign({},i),c=n.className||o.className;a.p=Object.assign({theme:R&&R()},n),a.o=/ *go\d+/.test(c),n.className=T.apply(a,r)+(c?" "+c:"");let m=e;return e[0]&&(m=n.as||e,delete n.as),z&&m[0]&&z(n),H(m,n)}return o}}var se=e=>typeof e=="function",S=(e,t)=>se(e)?e(t):e,re=(()=>{let e=0;return()=>(++e).toString()})(),U=(()=>{let e;return()=>{if(e===void 0&&typeof window<"u"){let t=matchMedia("(prefers-reduced-motion: reduce)");e=!t||t.matches}return e}})(),ie=20,M="default",q=(e,t)=>{let{toastLimit:a}=e.settings;switch(t.type){case 0:return{...e,toasts:[t.toast,...e.toasts].slice(0,a)};case 1:return{...e,toasts:e.toasts.map(s=>s.id===t.toast.id?{...s,...t.toast}:s)};case 2:let{toast:r}=t;return q(e,{type:e.toasts.find(s=>s.id===r.id)?1:0,toast:r});case 3:let{toastId:o}=t;return{...e,toasts:e.toasts.map(s=>s.id===o||o===void 0?{...s,dismissed:!0,visible:!1}:s)};case 4:return t.toastId===void 0?{...e,toasts:[]}:{...e,toasts:e.toasts.filter(s=>s.id!==t.toastId)};case 5:return{...e,pausedAt:t.time};case 6:let i=t.time-(e.pausedAt||0);return{...e,pausedAt:void 0,toasts:e.toasts.map(s=>({...s,pauseDuration:s.pauseDuration+i}))}}},O=[],J={toasts:[],pausedAt:void 0,settings:{toastLimit:ie}},x={},K=(e,t=M)=>{x[t]=q(x[t]||J,e),O.forEach(([a,r])=>{a===t&&r(x[t])})},Y=e=>Object.keys(x).forEach(t=>K(e,t)),oe=e=>Object.keys(x).find(t=>x[t].toasts.some(a=>a.id===e)),I=(e=M)=>t=>{K(t,e)},ne={blank:4e3,error:4e3,success:2e3,loading:1/0,custom:4e3},le=(e={},t=M)=>{let[a,r]=d.useState(x[t]||J),o=d.useRef(x[t]);d.useEffect(()=>(o.current!==x[t]&&r(x[t]),O.push([t,r]),()=>{let s=O.findIndex(([n])=>n===t);s>-1&&O.splice(s,1)}),[t]);let i=a.toasts.map(s=>{var n,c,m;return{...e,...e[s.type],...s,removeDelay:s.removeDelay||((n=e[s.type])==null?void 0:n.removeDelay)||(e==null?void 0:e.removeDelay),duration:s.duration||((c=e[s.type])==null?void 0:c.duration)||(e==null?void 0:e.duration)||ne[s.type],style:{...e.style,...(m=e[s.type])==null?void 0:m.style,...s.style}}});return{...a,toasts:i}},ce=(e,t="blank",a)=>({createdAt:Date.now(),visible:!0,dismissed:!1,type:t,ariaProps:{role:"status","aria-live":"polite"},message:e,pauseDuration:0,...a,id:(a==null?void 0:a.id)||re()}),$=e=>(t,a)=>{let r=ce(t,e,a);return I(r.toasterId||oe(r.id))({type:2,toast:r}),r.id},g=(e,t)=>$("blank")(e,t);g.error=$("error");g.success=$("success");g.loading=$("loading");g.custom=$("custom");g.dismiss=(e,t)=>{let a={type:3,toastId:e};t?I(t)(a):Y(a)};g.dismissAll=e=>g.dismiss(void 0,e);g.remove=(e,t)=>{let a={type:4,toastId:e};t?I(t)(a):Y(a)};g.removeAll=e=>g.remove(void 0,e);g.promise=(e,t,a)=>{let r=g.loading(t.loading,{...a,...a==null?void 0:a.loading});return typeof e=="function"&&(e=e()),e.then(o=>{let i=t.success?S(t.success,o):void 0;return i?g.success(i,{id:r,...a,...a==null?void 0:a.success}):g.dismiss(r),o}).catch(o=>{let i=t.error?S(t.error,o):void 0;i?g.error(i,{id:r,...a,...a==null?void 0:a.error}):g.dismiss(r)}),e};var de=1e3,pe=(e,t="default")=>{let{toasts:a,pausedAt:r}=le(e,t),o=d.useRef(new Map).current,i=d.useCallback((u,f=de)=>{if(o.has(u))return;let h=setTimeout(()=>{o.delete(u),s({type:4,toastId:u})},f);o.set(u,h)},[]);d.useEffect(()=>{if(r)return;let u=Date.now(),f=a.map(h=>{if(h.duration===1/0)return;let y=(h.duration||0)+h.pauseDuration-(u-h.createdAt);if(y<0){h.visible&&g.dismiss(h.id);return}return setTimeout(()=>g.dismiss(h.id,t),y)});return()=>{f.forEach(h=>h&&clearTimeout(h))}},[a,r,t]);let s=d.useCallback(I(t),[t]),n=d.useCallback(()=>{s({type:5,time:Date.now()})},[s]),c=d.useCallback((u,f)=>{s({type:1,toast:{id:u,height:f}})},[s]),m=d.useCallback(()=>{r&&s({type:6,time:Date.now()})},[r,s]),p=d.useCallback((u,f)=>{let{reverseOrder:h=!1,gutter:y=8,defaultPosition:D}=f||{},E=a.filter(b=>(b.position||D)===(u.position||D)&&b.height),k=E.findIndex(b=>b.id===u.id),C=E.filter((b,P)=>P<k&&b.visible).length;return E.filter(b=>b.visible).slice(...h?[C+1]:[0,C]).reduce((b,P)=>b+(P.height||0)+y,0)},[a]);return d.useEffect(()=>{a.forEach(u=>{if(u.dismissed)i(u.id,u.removeDelay);else{let f=o.get(u.id);f&&(clearTimeout(f),o.delete(u.id))}})},[a,i]),{toasts:a,handlers:{updateHeight:c,startPause:n,endPause:m,calculateOffset:p}}},ue=j`
from {
  transform: scale(0) rotate(45deg);
	opacity: 0;
}
to {
 transform: scale(1) rotate(45deg);
  opacity: 1;
}`,me=j`
from {
  transform: scale(0);
  opacity: 0;
}
to {
  transform: scale(1);
  opacity: 1;
}`,fe=j`
from {
  transform: scale(0) rotate(90deg);
	opacity: 0;
}
to {
  transform: scale(1) rotate(90deg);
	opacity: 1;
}`,he=N("div")`
  width: 20px;
  opacity: 0;
  height: 20px;
  border-radius: 10px;
  background: ${e=>e.primary||"#ff4b4b"};
  position: relative;
  transform: rotate(45deg);

  animation: ${ue} 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)
    forwards;
  animation-delay: 100ms;

  &:after,
  &:before {
    content: '';
    animation: ${me} 0.15s ease-out forwards;
    animation-delay: 150ms;
    position: absolute;
    border-radius: 3px;
    opacity: 0;
    background: ${e=>e.secondary||"#fff"};
    bottom: 9px;
    left: 4px;
    height: 2px;
    width: 12px;
  }

  &:before {
    animation: ${fe} 0.15s ease-out forwards;
    animation-delay: 180ms;
    transform: rotate(90deg);
  }
`,ge=j`
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
`,ye=N("div")`
  width: 12px;
  height: 12px;
  box-sizing: border-box;
  border: 2px solid;
  border-radius: 100%;
  border-color: ${e=>e.secondary||"#e0e0e0"};
  border-right-color: ${e=>e.primary||"#616161"};
  animation: ${ge} 1s linear infinite;
`,be=j`
from {
  transform: scale(0) rotate(45deg);
	opacity: 0;
}
to {
  transform: scale(1) rotate(45deg);
	opacity: 1;
}`,xe=j`
0% {
	height: 0;
	width: 0;
	opacity: 0;
}
40% {
  height: 0;
	width: 6px;
	opacity: 1;
}
100% {
  opacity: 1;
  height: 10px;
}`,ve=N("div")`
  width: 20px;
  opacity: 0;
  height: 20px;
  border-radius: 10px;
  background: ${e=>e.primary||"#61d345"};
  position: relative;
  transform: rotate(45deg);

  animation: ${be} 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)
    forwards;
  animation-delay: 100ms;
  &:after {
    content: '';
    box-sizing: border-box;
    animation: ${xe} 0.2s ease-out forwards;
    opacity: 0;
    animation-delay: 200ms;
    position: absolute;
    border-right: 2px solid;
    border-bottom: 2px solid;
    border-color: ${e=>e.secondary||"#fff"};
    bottom: 6px;
    left: 6px;
    height: 10px;
    width: 6px;
  }
`,je=N("div")`
  position: absolute;
`,we=N("div")`
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
  min-width: 20px;
  min-height: 20px;
`,Ne=j`
from {
  transform: scale(0.6);
  opacity: 0.4;
}
to {
  transform: scale(1);
  opacity: 1;
}`,ke=N("div")`
  position: relative;
  transform: scale(0.6);
  opacity: 0.4;
  min-width: 20px;
  animation: ${Ne} 0.3s 0.12s cubic-bezier(0.175, 0.885, 0.32, 1.275)
    forwards;
`,Ee=({toast:e})=>{let{icon:t,type:a,iconTheme:r}=e;return t!==void 0?typeof t=="string"?d.createElement(ke,null,t):t:a==="blank"?null:d.createElement(we,null,d.createElement(ye,{...r}),a!=="loading"&&d.createElement(je,null,a==="error"?d.createElement(he,{...r}):d.createElement(ve,{...r})))},Ce=e=>`
0% {transform: translate3d(0,${e*-200}%,0) scale(.6); opacity:.5;}
100% {transform: translate3d(0,0,0) scale(1); opacity:1;}
`,$e=e=>`
0% {transform: translate3d(0,0,-1px) scale(1); opacity:1;}
100% {transform: translate3d(0,${e*-150}%,-1px) scale(.6); opacity:0;}
`,De="0%{opacity:0;} 100%{opacity:1;}",Ae="0%{opacity:1;} 100%{opacity:0;}",Oe=N("div")`
  display: flex;
  align-items: center;
  background: #fff;
  color: #363636;
  line-height: 1.3;
  will-change: transform;
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.1), 0 3px 3px rgba(0, 0, 0, 0.05);
  max-width: 350px;
  pointer-events: auto;
  padding: 8px 10px;
  border-radius: 8px;
`,Se=N("div")`
  display: flex;
  justify-content: center;
  margin: 4px 10px;
  color: inherit;
  flex: 1 1 auto;
  white-space: pre-line;
`,Te=(e,t)=>{let a=e.includes("top")?1:-1,[r,o]=U()?[De,Ae]:[Ce(a),$e(a)];return{animation:t?`${j(r)} 0.35s cubic-bezier(.21,1.02,.73,1) forwards`:`${j(o)} 0.4s forwards cubic-bezier(.06,.71,.55,1)`}},Ie=d.memo(({toast:e,position:t,style:a,children:r})=>{let o=e.height?Te(e.position||t||"top-center",e.visible):{opacity:0},i=d.createElement(Ee,{toast:e}),s=d.createElement(Se,{...e.ariaProps},S(e.message,e));return d.createElement(Oe,{className:e.className,style:{...o,...a,...e.style}},typeof r=="function"?r({icon:i,message:s}):d.createElement(d.Fragment,null,i,s))});ae(d.createElement);var Pe=({id:e,className:t,style:a,onHeightUpdate:r,children:o})=>{let i=d.useCallback(s=>{if(s){let n=()=>{let c=s.getBoundingClientRect().height;r(e,c)};n(),new MutationObserver(n).observe(s,{subtree:!0,childList:!0,characterData:!0})}},[e,r]);return d.createElement("div",{ref:i,className:t,style:a},o)},Fe=(e,t)=>{let a=e.includes("top"),r=a?{top:0}:{bottom:0},o=e.includes("center")?{justifyContent:"center"}:e.includes("right")?{justifyContent:"flex-end"}:{};return{left:0,right:0,display:"flex",position:"absolute",transition:U()?void 0:"all 230ms cubic-bezier(.21,1.02,.73,1)",transform:`translateY(${t*(a?1:-1)}px)`,...r,...o}},Re=T`
  z-index: 9999;
  > * {
    pointer-events: auto;
  }
`,A=16,ze=({reverseOrder:e,position:t="top-center",toastOptions:a,gutter:r,children:o,toasterId:i,containerStyle:s,containerClassName:n})=>{let{toasts:c,handlers:m}=pe(a,i);return d.createElement("div",{"data-rht-toaster":i||"",style:{position:"fixed",zIndex:9999,top:A,left:A,right:A,bottom:A,pointerEvents:"none",...s},className:n,onMouseEnter:m.startPause,onMouseLeave:m.endPause},c.map(p=>{let u=p.position||t,f=m.calculateOffset(p,{reverseOrder:e,gutter:r,defaultPosition:t}),h=Fe(u,f);return d.createElement(Pe,{id:p.id,key:p.id,onHeightUpdate:m.updateHeight,className:p.visible?Re:"",style:h},p.type==="custom"?S(p.message,p):o?o(p):d.createElement(Ie,{toast:p,position:u}))}))},F=g;const Me=`masala dosa, 70, 6.0
idli sambar, 45, 5.0
chole bhature, 110, 16.0`,L="http://127.0.0.1:8000";function _e(){const[e,t]=d.useState("200"),[a,r]=d.useState(""),[o,i]=d.useState(Me),[s,n]=d.useState(!1),[c,m]=d.useState(null),p=d.useMemo(()=>({react:typeof window<"u"?window.location.origin:"http://localhost:5173",backend:L,classicApp:`${L}/app`}),[]);async function u(y){var E;y.preventDefault(),n(!0),m(null);const D={limit:e,detail:o,max_calories:a.trim()?Number(a):null};try{const k=await fetch("/api/optimize",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(D)}),C=await k.json().catch(()=>({}));if(!k.ok){F.error(C.error||`Request failed (${k.status})`);return}m(C);const b=(E=C.bnb)==null?void 0:E.protein;b!=null&&F.success(`Optimal protein: ${b} g`)}catch(k){F.error(k.message||"Network error — is Flask running on port 8000?")}finally{n(!1)}}const f=c==null?void 0:c.bnb,h=f==null?void 0:f.selected;return l.jsxs(l.Fragment,{children:[l.jsx("div",{className:"nutri-root-bg","aria-hidden":!0}),l.jsxs("div",{className:"nutri-main",children:[l.jsxs("header",{className:"app-header glass-panel",children:[l.jsx("h1",{className:"app-title",children:"NutriApp"}),l.jsxs("p",{className:"app-sub",children:["React frontend · maximise protein (g) within your ₹ budget. API:"," ",l.jsx("code",{className:"mono",children:"POST /api/optimize"})]})]}),l.jsxs("form",{className:"glass-panel app-form",onSubmit:u,children:[l.jsxs("label",{className:"label-glass",children:["Daily budget (₹)",l.jsx("input",{className:"input-glass mono",type:"text",inputMode:"decimal",value:e,onChange:y=>t(y.target.value),required:!0})]}),l.jsxs("label",{className:"label-glass",children:["Max calories (optional)",l.jsx("input",{className:"input-glass mono",type:"number",min:0,step:1,value:a,onChange:y=>r(y.target.value),placeholder:"e.g. 2200"})]}),l.jsxs("label",{className:"label-glass",children:["Menu (one line per dish: name, ₹ price, protein g)",l.jsx("textarea",{className:"input-glass mono textarea-glass",value:o,onChange:y=>i(y.target.value),rows:8,spellCheck:!1})]}),l.jsx("button",{className:"btn-glass-primary",type:"submit",disabled:s,children:s?"Calculating…":"Calculate maximum protein"})]}),c&&f&&l.jsxs("section",{className:"glass-panel app-results",children:[l.jsx("h2",{className:"results-title",children:"Results"}),l.jsxs("p",{className:"mono results-line",children:[l.jsx("strong",{children:"Protein"})," · ",f.protein," g · ",l.jsx("strong",{children:"Time"})," ·"," ",typeof f.time_sec=="number"?`${f.time_sec.toFixed(4)} s`:"—"]}),Array.isArray(h)&&h.length>0&&l.jsxs(l.Fragment,{children:[l.jsx("p",{className:"form-label-glass",children:"Best combo"}),l.jsx("ol",{className:"ordered",children:h.map(y=>l.jsx("li",{children:y},y))})]}),l.jsx("p",{className:"small-muted",children:"Full comparison JSON (DP, greedy, trace…) is in the browser devtools network response. For the 3D B&B replay and charts, open the classic app (same run via form POST)."})]})]}),l.jsxs("footer",{className:"nutri-link-footer",children:[l.jsxs("span",{children:[l.jsx("strong",{children:"React UI:"})," ",l.jsx("a",{href:p.react,children:p.react})]}),l.jsxs("span",{children:[l.jsx("strong",{children:"Flask API:"})," ",l.jsx("a",{href:p.backend,children:p.backend})]}),l.jsxs("span",{children:[l.jsx("strong",{children:"Classic app (Jinja + 3D replay):"})," ",l.jsx("a",{href:p.classicApp,children:p.classicApp})]})]})]})}Z(document.getElementById("root")).render(l.jsxs(Q.StrictMode,{children:[l.jsx(_e,{}),l.jsx(ze,{position:"top-center",gutter:12,containerClassName:"nutri-toaster-wrap",toastOptions:{duration:2400,className:"nutri-glass-toast"}})]}));
