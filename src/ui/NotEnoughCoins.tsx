import { useTranslation } from 'react-i18next';

import { Button } from './Button';
import { Overlay } from './Overlay';

interface Props {
  missing: number;
  onClose: () => void;
  /** Omit inside the Shop: there the dialog shows Close only. */
  onShop?: () => void;
}

export function NotEnoughCoins({ missing, onClose, onShop }: Props) {
  const { t } = useTranslation();
  return (
    <Overlay
      title={t('shop.notEnoughTitle')}
      message={t('shop.notEnoughBody', { count: missing })}
      icon="wallet"
      iconTone="gold"
      onBack={onClose}
    >
      {onShop ? <Button label={t('shop.goToShop')} icon="cart" onPress={onShop} /> : null}
      <Button label={t('common.close')} variant={onShop ? 'ghost' : 'primary'} onPress={onClose} />
    </Overlay>
  );
}
