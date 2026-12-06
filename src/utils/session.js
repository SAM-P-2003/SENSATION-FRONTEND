export const initial = () => {
    try {
        return JSON.parse(sessionStorage.getItem('sensation-session'));
    }
    catch {
        return null;
    }
};
