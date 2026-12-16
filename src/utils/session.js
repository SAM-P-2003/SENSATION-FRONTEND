export const initial=()=>{try{return JSON.parse(sessionStorage.getItem('sensation-session-v16')||localStorage.getItem('sensation-session-v16')||'null');}catch{return null;}};
export function persist(s){const storage=s.user.role==='ADMIN'?sessionStorage:localStorage;storage.setItem('sensation-session-v16',JSON.stringify(s));}
export function clearSession(){localStorage.removeItem('sensation-session-v16');sessionStorage.removeItem('sensation-session-v16');}
