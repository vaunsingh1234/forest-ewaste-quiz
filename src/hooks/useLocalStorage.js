import { useState, useCallback } from 'react';

export function useLocalStorage(key, initialValue) {
  const [storedValue, setStoredValue] = useState(() => {
    try {
      const item = window.localStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch (error) {
      console.error('LocalStorage read error:', error);
      return initialValue;
    }
  });

  const setValue = useCallback((value) => {
    try {
      setStoredValue(prev => {
        const valueToStore = value instanceof Function ? value(prev) : value;
        window.localStorage.setItem(key, JSON.stringify(valueToStore));
        if (key === 'ewaste-game-state') window.localStorage.setItem(`${key}:updatedAt`, String(Date.now()));
        return valueToStore;
      });
    } catch (error) {
      console.error('LocalStorage write error:', error);
    }
  }, [key]);

  return [storedValue, setValue];
}
