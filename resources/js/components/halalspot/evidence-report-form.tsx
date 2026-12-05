import { useRef, useState, type FormEvent } from 'react';
import { jsonPost } from '@/lib/json-post';

export function EvidenceReportForm({
    placeId,
    enabled,
}: {
    placeId: string;
    enabled: boolean;
}) {
    const [category, setCategory] = useState('certificate_concern');
    const [description, setDescription] = useState('');
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const pending = useRef(false);
    const website = useRef<HTMLInputElement>(null);
    async function submit(event: FormEvent) {
        event.preventDefault();
        if (pending.current || !enabled) return;
        pending.current = true;
        setBusy(true);
        setMessage('');
        setError('');
        try {
            const response = await jsonPost(
                `/restaurants/${encodeURIComponent(placeId)}/halal-reports`,
                {
                    category,
                    description,
                    website: website.current?.value ?? '',
                },
            );
            if (response.ok) {
                setDescription('');
                setMessage(
                    'Your report was received for private staff review. A report does not establish a violation.',
                );
            } else if (response.status === 429)
                setError(
                    'Too many reports were submitted. Please wait before trying again.',
                );
            else if (response.status === 422)
                setError(
                    'Choose a report category and enter a description between 20 and 2,000 characters without personal details.',
                );
            else if (response.status === 404)
                setError(
                    'This restaurant is no longer available for public reporting.',
                );
            else
                setError(
                    'Reporting is temporarily unavailable. Your report was not confirmed.',
                );
        } catch {
            setError(
                'Connection interrupted. You can retry the same report safely.',
            );
        } finally {
            pending.current = false;
            setBusy(false);
        }
    }
    return (
        <section
            aria-labelledby="report-evidence-heading"
            className="space-y-4 rounded-xl border border-border p-5"
        >
            <h2 id="report-evidence-heading" className="text-xl font-semibold">
                Report a halal information concern
            </h2>
            <p className="text-sm text-muted-foreground">
                Reports are reviewed privately. Do not include names, contact
                details, identity documents or other personal information. An
                unreviewed report does not change a restaurant's halal
                classification.
            </p>
            {!enabled ? (
                <p className="text-sm text-muted-foreground">
                    Reporting is temporarily unavailable.
                </p>
            ) : (
                <form onSubmit={submit} aria-busy={busy} className="space-y-4">
                    <fieldset disabled={busy} className="space-y-4">
                        <label className="hidden" aria-hidden="true">
                            Leave this blank
                            <input
                                ref={website}
                                type="text"
                                name="website"
                                tabIndex={-1}
                                autoComplete="off"
                            />
                        </label>
                        <label className="block text-sm font-semibold">
                            Report category
                            <select
                                className="mt-1 min-h-11 w-full rounded-lg border bg-background px-3"
                                value={category}
                                onChange={(event) =>
                                    setCategory(event.target.value)
                                }
                            >
                                <option value="certificate_concern">
                                    Certificate concern
                                </option>
                                <option value="declaration_concern">
                                    Declaration concern
                                </option>
                                <option value="incorrect_information">
                                    Incorrect halal information
                                </option>
                                <option value="other">Other concern</option>
                            </select>
                        </label>
                        <label className="block text-sm font-semibold">
                            Describe the concern
                            <textarea
                                required
                                minLength={20}
                                maxLength={2000}
                                value={description}
                                onChange={(event) =>
                                    setDescription(event.target.value)
                                }
                                className="mt-1 min-h-28 w-full rounded-lg border bg-background p-3"
                            />
                        </label>
                        <button
                            type="submit"
                            className="min-h-11 rounded-xl border px-4 font-semibold"
                        >
                            {busy
                                ? 'Submitting report…'
                                : 'Submit private report'}
                        </button>
                    </fieldset>
                </form>
            )}
            {message && (
                <p role="status" className="text-sm">
                    {message}
                </p>
            )}
            {error && (
                <p role="alert" className="text-sm text-destructive">
                    {error}
                </p>
            )}
        </section>
    );
}
