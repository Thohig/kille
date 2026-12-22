import { useEffect, useRef } from 'preact/hooks';

/**
 * Är sidan kvar? Kontrolleras efter ett väntande anrop, så att ett sent svar inte flyttar den som
 * har gått till en annan sida.
 */
export function useMounted(): { readonly current: boolean } {
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => void (mounted.current = false);
  }, []);
  return mounted;
}
