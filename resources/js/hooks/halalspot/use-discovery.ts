import { router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import type { DiscoveryFilters } from '@/types/halalspot/discovery';

export function useDiscovery(filters: DiscoveryFilters) {
    const [selection, setSelection] = useState(filters);
    const [phase, setPhase] = useState<'idle' | 'loading' | 'error'>('idle');
    const desired = useRef(filters);
    const sequence = useRef(0);
    const active = useRef<{ cancel: () => void } | null>(null);
    useEffect(() => {
        setSelection(filters);
        desired.current = filters;
    }, [filters]);
    useEffect(
        () => () => {
            sequence.current++;
            active.current?.cancel();
        },
        [],
    );
    function navigate(next: DiscoveryFilters, page = 1) {
        desired.current = next;
        setSelection(next);
        const request = ++sequence.current;
        active.current?.cancel();
        setPhase('loading');
        router.get(
            '/',
            { ...next, page },
            {
                replace: true,
                preserveState: true,
                preserveScroll: true,
                onCancelToken: (token) => {
                    if (request === sequence.current) active.current = token;
                    else token.cancel();
                },
                onHttpException: () => {
                    if (request === sequence.current) setPhase('error');
                    return false;
                },
                onError: () => {
                    if (request === sequence.current) setPhase('error');
                },
                onNetworkError: () => {
                    if (request === sequence.current) setPhase('error');
                    return false;
                },
                onFinish: () => {
                    if (request === sequence.current) {
                        active.current = null;
                        setPhase((current) =>
                            current === 'error' ? current : 'idle',
                        );
                    }
                },
            },
        );
    }
    function update(change: Partial<DiscoveryFilters>) {
        navigate({ ...desired.current, ...change });
    }
    return {
        selection,
        phase,
        update,
        navigate,
        retry: () => navigate(desired.current),
    };
}
