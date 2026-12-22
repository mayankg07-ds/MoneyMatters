import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';

/** App dialog: traps focus, closes on Escape, locks page scroll. */
export default function Modal({ title, onClose, children }) {
    return (
        <Dialog.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
            <Dialog.Portal>
                <Dialog.Overlay className="modal-overlay">
                    <Dialog.Content className="modal" aria-describedby={undefined}>
                        <div className="modal-header">
                            <Dialog.Title asChild><h2>{title}</h2></Dialog.Title>
                            <Dialog.Close className="btn-icon" aria-label="Close"><X size={18} /></Dialog.Close>
                        </div>
                        {children}
                    </Dialog.Content>
                </Dialog.Overlay>
            </Dialog.Portal>
        </Dialog.Root>
    );
}
