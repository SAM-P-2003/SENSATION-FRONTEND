export const initial = () => {
    try {
        const s=JSON.parse(sessionStorage.getItem('sensation-session-v15'));
        return ['ADMIN','WAITER','KITCHEN'].includes(s?.user?.role)?s:null;
    }
    catch {
        return null;
    }
};
