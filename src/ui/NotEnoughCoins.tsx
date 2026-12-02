import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import { Button } from './Button';
import { Overlay } from './Overlay';
import { colors, type } from './tokens';

interface Props {
  missing: number;
  onClose: () => void;
  /** Omit inside the Shop: there the dialog shows Close only. */
  onShop?: () => void;
}

export function NotEnoughCoins({ missing, onClose, onShop }: Props) {
  const { t } = useTranslation();
  return (
    <Overlay title={t('shop.notEnoughTitle')} onBack={onClose}>
      <Text style={styles.body}>{t('shop.notEnoughBody', { count: missing })}</Text>
      {onShop ? <Button label={t('shop.goToShop')} onPress={onShop} /> : null}
      <Button
        label={t('common.close')}
        variant={onShop ? 'secondary' : 'primary'}
        onPress={onClose}
      />
    </Overlay>
  );
}

const styles = StyleSheet.create({
  body: { ...type.body, color: colors.inkSoft, textAlign: 'center' },
});
