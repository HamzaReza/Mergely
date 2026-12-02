import type { ReactNode } from 'react';

import type { IconName } from './Button';
import { Overlay, type OverlayIconTone } from './Overlay';

interface Props {
  title: string;
  message?: ReactNode;
  /** Back and a backdrop tap close the sheet. */
  onClose: () => void;
  icon?: IconName;
  iconTone?: OverlayIconTone;
  children: ReactNode;
}

/** A bottom sheet: the overlay card anchored to the bottom edge, sliding up. */
export function Sheet({ title, message, onClose, icon, iconTone, children }: Props) {
  return (
    <Overlay
      title={title}
      message={message}
      onBack={onClose}
      onBackdropPress={onClose}
      placement="bottom"
      icon={icon}
      iconTone={iconTone}
    >
      {children}
    </Overlay>
  );
}
