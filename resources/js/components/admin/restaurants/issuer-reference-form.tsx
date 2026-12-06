import { useForm } from '@inertiajs/react';
import { useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import InputError from '@/components/input-error';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';

export function IssuerReferenceForm({
    issuer,
}: {
    issuer: {
        id: number;
        name: string;
        abbreviation: string | null;
        revision: number;
    };
}) {
    const form = useForm({
        name: issuer.name,
        abbreviation: issuer.abbreviation ?? '',
        expected_revision: issuer.revision,
        reason: '',
    });
    const [open, setOpen] = useState(false);
    const [error, setError] = useState('');
    const pending = useRef(false);
    function submit(event: FormEvent) {
        event.preventDefault();
        if (pending.current || error) return;
        pending.current = true;
        const uncertain = () => {
            setError(
                'Unable to confirm the update. Reload the directory and review history before retrying.',
            );
            return false;
        };
        form.patch(`/admin/halal-issuers/${issuer.id}/reference`, {
            preserveScroll: true,
            onSuccess: () => setOpen(false),
            onHttpException: uncertain,
            onNetworkError: uncertain,
            onCancel: () => {
                uncertain();
            },
            onFinish: () => {
                pending.current = false;
            },
        });
    }
    return (
        <Dialog
            open={open}
            onOpenChange={(value) => {
                if (!pending.current) setOpen(value);
            }}
        >
            <DialogTrigger asChild>
                <Button variant="outline">Edit reference information</Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90dvh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Edit issuer reference</DialogTitle>
                    <DialogDescription>
                        Correct organization spelling or abbreviation. Keep the
                        same organization identity. This does not change
                        restrictions, accreditation records or qualified
                        approval.
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={submit} className="space-y-4">
                    <fieldset
                        disabled={form.processing || Boolean(error)}
                        className="space-y-4"
                    >
                        {(
                            [
                                ['name', 'Organization name'],
                                ['abbreviation', 'Abbreviation (optional)'],
                                ['reason', 'Reason for reference correction'],
                            ] as const
                        ).map(([key, label]) => (
                            <label
                                key={key}
                                className="block text-sm font-semibold"
                            >
                                {label}
                                <input
                                    required={key !== 'abbreviation'}
                                    minLength={
                                        key === 'reason' ? 20 : undefined
                                    }
                                    maxLength={
                                        key === 'reason'
                                            ? 5000
                                            : key === 'abbreviation'
                                              ? 100
                                              : 255
                                    }
                                    value={form.data[key]}
                                    onChange={(event) =>
                                        form.setData(key, event.target.value)
                                    }
                                    className="mt-1 min-h-11 w-full rounded-lg border bg-background px-3 py-2"
                                />
                                <InputError message={form.errors[key]} />
                            </label>
                        ))}
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setOpen(false)}
                            >
                                Cancel
                            </Button>
                            <Button type="submit">
                                Save reference information
                            </Button>
                        </DialogFooter>
                    </fieldset>
                    {error && (
                        <p role="alert" className="text-sm text-destructive">
                            {error}
                        </p>
                    )}
                </form>
            </DialogContent>
        </Dialog>
    );
}
