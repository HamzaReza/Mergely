import { Link } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

// Phase 0 start screen: the game screen replaces this in Phase 1.
export default function Index() {
  return (
    <View style={styles.root}>
      <Text style={styles.title} accessibilityRole="header">
        Mergely
      </Text>
      {__DEV__ ? (
        <Link href="/dev/spike" style={styles.link}>
          Physics spike (80 bodies)
        </Link>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFF4E6' },
  title: { fontSize: 40, fontWeight: '800', color: '#3B2A1A' },
  link: { marginTop: 24, padding: 14, fontSize: 18, color: '#C2410C', minHeight: 44 },
});
