export function RestaurantHalalStatus({
    status,
}: {
    status: 'unknown' | 'verified_certification' | 'self_declared';
}) {
    return (
        <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
            Halal:{' '}
            {status === 'verified_certification'
                ? 'Verified Certification'
                : status === 'self_declared'
                  ? 'Self-declared halal'
                  : 'Unknown'}
        </p>
    );
}
