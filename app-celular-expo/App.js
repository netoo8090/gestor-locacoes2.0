import React from 'react';
import { View, ActivityIndicator, StyleSheet, useColorScheme } from 'react-native';
import { SQLiteProvider } from 'expo-sqlite';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { Sora_600SemiBold, Sora_700Bold } from '@expo-google-fonts/sora';
import { DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold } from '@expo-google-fonts/dm-sans';
import { DMMono_400Regular, DMMono_500Medium } from '@expo-google-fonts/dm-mono';

import { DATABASE_NAME, migrateDbIfNeeded } from './src/db/database';
import { getColors } from './src/theme/theme';
import RootNavigator from './src/navigation/RootNavigator';

function Loading({ colors }) {
  return (
    <View style={[styles.loading, { backgroundColor: colors.paper }]}>
      <ActivityIndicator size="large" color={colors.primaryInk} />
    </View>
  );
}

export default function App() {
  const scheme = useColorScheme();
  const colors = getColors(scheme);

  const [fontesProntas, erroFontes] = useFonts({
    Sora_600SemiBold, Sora_700Bold,
    DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold,
    DMMono_400Regular, DMMono_500Medium,
  });

  const navTheme = {
    ...(scheme === 'dark' ? DarkTheme : DefaultTheme),
    colors: {
      ...(scheme === 'dark' ? DarkTheme.colors : DefaultTheme.colors),
      background: colors.paper,
      card: colors.paper,
      text: colors.ink,
      border: colors.line,
      primary: colors.primaryInk,
    },
  };

  // Se as fontes falharem ao carregar, o app abre mesmo assim com a fonte do sistema.
  if (!fontesProntas && !erroFontes) return <Loading colors={colors} />;

  return (
    <React.Suspense fallback={<Loading colors={colors} />}>
      <SQLiteProvider databaseName={DATABASE_NAME} onInit={migrateDbIfNeeded}>
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        <NavigationContainer theme={navTheme}>
          <RootNavigator />
        </NavigationContainer>
      </SQLiteProvider>
    </React.Suspense>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
