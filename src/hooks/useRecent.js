import { useCallback, useEffect, useState } from 'react';

const MAX_ITEMS = 25;
const storage = () => (typeof window !== 'undefined' ? window.localStorage : null);

const read = (key) => {
    try {
        return JSON.parse(storage()?.getItem(key) || '[]');
    } catch {
        return [];
    }
};

/**
 * Items the user created or opened, newest first, kept in this browser (localStorage `key`):
 * for collections the API cannot list. Items need an `id`; remember() merges into an existing one.
 */
export function useRecent(key) {
    const [items, setItems] = useState([]);

    useEffect(() => setItems(read(key)), [key]); // after mount: no localStorage during SSR

    const save = useCallback(
        (update) =>
            setItems((current) => {
                const next = update(current).slice(0, MAX_ITEMS);
                storage()?.setItem(key, JSON.stringify(next));
                return next;
            }),
        [key],
    );

    const remember = useCallback(
        (item) =>
            save((current) => {
                const existing = current.find((other) => other.id === item.id);
                return [{ ...existing, ...item }, ...current.filter((other) => other.id !== item.id)];
            }),
        [save],
    );
    const forget = useCallback((id) => save((current) => current.filter((item) => item.id !== id)), [save]);

    return { items, remember, forget };
}

export default useRecent;
