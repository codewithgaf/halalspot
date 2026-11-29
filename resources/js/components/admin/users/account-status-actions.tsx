import { useForm } from '@inertiajs/react';
import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { reactivate, show, suspend } from '@/routes/admin/users';

type StatusAccount = {
    id: number;
    name: string;
    email: string;
    account_status: 'active' | 'suspended';
    can_manage_status: boolean;
};

// Match Laravel's TrimStrings (Str::trim), followed by the request's PHP trim.
function normalizeReason(reason: string): string {
    const invisibleCharacters =
        '\u0000\u0085\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180e\u200b\u200c\u200d\u200e\u200f\u2060\u2061\u2062\u2063\u2064\u2065\u206a\u206b\u206c\u206d\u206e\u206f\u2800\u3164\uffa0\u{1d159}\u{1d173}\u{1d174}\u{1d175}\u{1d176}\u{1d177}\u{1d178}\u{1d179}\u{1d17a}\u{e0020}';
    const characters = Array.from(reason);
    const isWhitespace = (character: string) =>
        /\s/u.test(character) || invisibleCharacters.includes(character);
    let start = 0;
    let end = characters.length;
    while (start < end && isWhitespace(characters[start])) start++;
    while (end > start && isWhitespace(characters[end - 1])) end--;

    return characters.slice(start, end).join('');
}

export function AccountStatusActions({ account }: { account: StatusAccount }) {
    const [open, setOpen] = useState(false);
    const [success, setSuccess] = useState('');
    const [recovery, setRecovery] = useState('');
    const reasonInput = useRef<HTMLTextAreaElement>(null);
    const id = useId();
    const form = useForm({ reason: '' });
    const active = account.account_status === 'active';
    const action = active ? 'Suspend account' : 'Reactivate account';
    const normalizedReason = normalizeReason(form.data.reason);
    // Laravel's string length validation counts Unicode code points, not UTF-16 units.
    const reasonLength = Array.from(normalizedReason).length;

    useEffect(() => {
        // Server errors arrive before React re-enables the pending textarea.
        if (open && !form.processing && form.errors.reason) {
            reasonInput.current?.focus();
        }
    }, [open, form.processing, form.errors.reason]);

    function changeOpen(next: boolean) {
        // Keep the outcome visible while a request may still commit on the server.
        if (form.processing) return;
        form.resetAndClearErrors();
        if (next) setSuccess('');
        setOpen(next);
    }

    function refreshAccount() {
        // A full GET rechecks access and discards stale form state, even after a 403.
        window.location.assign(show.url(account.id));
    }

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (form.processing || recovery || !account.can_manage_status) return;

        if (reasonLength < 10 || reasonLength > 500) {
            form.setError(
                'reason',
                'Enter a reason of 10–500 characters after trimming whitespace.',
            );
            reasonInput.current?.focus();
            return;
        }

        const expectedStatus = active ? 'suspended' : 'active';
        form.transform(() => ({ reason: normalizedReason }));
        form.patch((active ? suspend : reactivate).url(account.id), {
            preserveScroll: true,
            onSuccess: (page) => {
                const updated = page.props.account as StatusAccount | undefined;
                if (
                    page.component !== 'admin/users/show' ||
                    updated?.id !== account.id ||
                    updated.account_status !== expectedStatus
                ) {
                    setRecovery(
                        'The account change could not be confirmed. Refresh account details before trying again.',
                    );
                    return;
                }
                setSuccess(
                    expectedStatus === 'suspended'
                        ? 'Account suspended successfully.'
                        : 'Account reactivated successfully.',
                );
                setOpen(false);
                form.resetAndClearErrors();
            },
            // Non-validation responses do not arrive in form.errors.
            onHttpException: (response) => {
                setRecovery(
                    response.status === 409
                        ? 'Account status changed since this page was loaded. Refresh account details before trying again.'
                        : response.status === 403
                          ? 'You no longer have permission to change this account. Refresh account details to check your access.'
                          : 'The account change could not be confirmed. Refresh account details before trying again.',
                );
                return false;
            },
            onNetworkError: () => {
                setRecovery(
                    'Connection interrupted. The account change could not be confirmed. Refresh account details before trying again.',
                );
                return false;
            },
        });
    }

    return (
        <section
            aria-labelledby={`${id}-title`}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-white/10 dark:bg-[#17241f]"
        >
            <h2 id={`${id}-title`} className="font-bold">
                Manage account access
            </h2>
            <p
                role="status"
                className="text-sm text-emerald-700 dark:text-emerald-300"
            >
                {success}
            </p>
            {!account.can_manage_status ? (
                <p className="text-sm text-slate-600 dark:text-slate-300">
                    This account is read-only. Your own account and
                    administrator accounts are protected from status changes.
                </p>
            ) : (
                <>
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                        {active
                            ? 'Suspension blocks authenticated access until the account is reactivated.'
                            : 'Reactivation restores authenticated access, subject to existing sign-in and security requirements.'}
                    </p>
                    <Dialog open={open} onOpenChange={changeOpen}>
                        <DialogTrigger asChild>
                            <Button
                                variant={active ? 'destructive' : 'default'}
                                className="min-h-11 w-full whitespace-normal sm:w-auto"
                                disabled={Boolean(recovery)}
                            >
                                {action}
                            </Button>
                        </DialogTrigger>
                        <DialogContent
                            className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl border-slate-200 bg-white text-slate-950 dark:border-white/15 dark:bg-[#17241f] dark:text-white"
                            onOpenAutoFocus={(event) => {
                                event.preventDefault();
                                reasonInput.current?.focus();
                            }}
                            onInteractOutside={(event) =>
                                event.preventDefault()
                            }
                            onEscapeKeyDown={(event) => {
                                if (form.processing) event.preventDefault();
                            }}
                        >
                            <DialogHeader className="pr-6 text-left">
                                <DialogTitle>{action}?</DialogTitle>
                                <DialogDescription className="text-slate-600 dark:text-slate-300">
                                    {active
                                        ? 'This will block authenticated access. An administrator can reactivate the account later.'
                                        : 'This will restore authenticated access. Existing sign-in and security requirements still apply.'}
                                </DialogDescription>
                            </DialogHeader>
                            <div className="min-w-0 rounded-xl bg-slate-50 p-3 text-sm dark:bg-white/5">
                                <p className="font-semibold break-words">
                                    {account.name}
                                </p>
                                <p className="break-all">{account.email}</p>
                                <p className="mt-1 text-xs">
                                    Account #{account.id}
                                </p>
                            </div>
                            <form
                                noValidate
                                onSubmit={submit}
                                className="space-y-4"
                                aria-busy={form.processing}
                            >
                                <div className="space-y-2">
                                    <Label htmlFor={`${id}-reason`}>
                                        Reason (required)
                                    </Label>
                                    <textarea
                                        ref={reasonInput}
                                        id={`${id}-reason`}
                                        name="reason"
                                        required
                                        rows={5}
                                        value={form.data.reason}
                                        disabled={
                                            form.processing || Boolean(recovery)
                                        }
                                        onChange={(event) => {
                                            form.setData(
                                                'reason',
                                                event.target.value,
                                            );
                                            form.clearErrors('reason');
                                        }}
                                        aria-invalid={Boolean(
                                            form.errors.reason,
                                        )}
                                        aria-describedby={`${id}-guidance ${form.errors.reason ? `${id}-error` : ''}`}
                                        className="block w-full resize-y rounded-xl border border-slate-300 bg-white p-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:opacity-60 dark:border-white/25 dark:bg-[#101b18] dark:text-white dark:focus-visible:outline-emerald-400"
                                    />
                                    <p
                                        id={`${id}-guidance`}
                                        className="text-xs text-slate-600 dark:text-slate-300"
                                    >
                                        {reasonLength}/500 characters after
                                        trimming. Use 10–500 characters.
                                    </p>
                                    <InputError
                                        id={`${id}-error`}
                                        role="alert"
                                        message={form.errors.reason}
                                    />
                                </div>
                                {recovery && (
                                    <div
                                        role="alert"
                                        className="space-y-3 text-sm text-amber-800 dark:text-amber-200"
                                    >
                                        <p>{recovery}</p>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            className="min-h-11 w-full whitespace-normal"
                                            onClick={refreshAccount}
                                            disabled={form.processing}
                                        >
                                            Refresh account details
                                        </Button>
                                    </div>
                                )}
                                <DialogFooter>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        className="min-h-11"
                                        disabled={form.processing}
                                        onClick={() => changeOpen(false)}
                                    >
                                        Cancel
                                    </Button>
                                    <Button
                                        type="submit"
                                        variant={
                                            active ? 'destructive' : 'default'
                                        }
                                        className="min-h-11 whitespace-normal"
                                        disabled={
                                            form.processing || Boolean(recovery)
                                        }
                                    >
                                        {form.processing
                                            ? 'Saving account status…'
                                            : `Confirm ${active ? 'suspension' : 'reactivation'}`}
                                    </Button>
                                </DialogFooter>
                                <p
                                    role="status"
                                    className="text-sm text-slate-600 dark:text-slate-300"
                                >
                                    {form.processing
                                        ? 'Saving account status. Please wait.'
                                        : ''}
                                </p>
                            </form>
                        </DialogContent>
                    </Dialog>
                </>
            )}
            {recovery && !open && (
                <div
                    role="alert"
                    className="space-y-3 text-sm text-amber-800 dark:text-amber-200"
                >
                    <p>{recovery}</p>
                    <Button
                        type="button"
                        variant="outline"
                        className="min-h-11 w-full whitespace-normal sm:w-auto"
                        onClick={refreshAccount}
                    >
                        Refresh account details
                    </Button>
                </div>
            )}
        </section>
    );
}
