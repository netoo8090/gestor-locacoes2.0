import React from 'react';
import { useColorScheme } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { getColors, fonts } from '../theme/theme';
import InicioScreen from '../screens/InicioScreen';
import LocacoesScreen from '../screens/LocacoesScreen';
import LocacaoFormScreen from '../screens/LocacaoFormScreen';
import LocacaoDetalheScreen from '../screens/LocacaoDetalheScreen';
import PagamentoFormScreen from '../screens/PagamentoFormScreen';
import EstoqueScreen from '../screens/EstoqueScreen';
import ProdutoFormScreen from '../screens/ProdutoFormScreen';
import ClientesScreen from '../screens/ClientesScreen';
import ClienteFormScreen from '../screens/ClienteFormScreen';
import ClienteDetalheScreen from '../screens/ClienteDetalheScreen';
import FinanceiroScreen from '../screens/FinanceiroScreen';
import DespesaFormScreen from '../screens/DespesaFormScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const ICONS = {
  Inicio: 'home-variant-outline',
  Locacoes: 'calendar-month-outline',
  Estoque: 'table-furniture',
  Clientes: 'account-group-outline',
  Financeiro: 'cash-multiple',
};

function Tabs() {
  const scheme = useColorScheme();
  const colors = getColors(scheme);
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primaryInk,
        tabBarInactiveTintColor: colors.inkSoft,
        tabBarStyle: { backgroundColor: colors.paperCard, borderTopColor: colors.line },
        tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 12 },
        tabBarIcon: ({ color }) => <MaterialCommunityIcons name={ICONS[route.name]} size={26} color={color} />,
      })}
    >
      <Tab.Screen name="Inicio" component={InicioScreen} options={{ title: 'Início' }} />
      <Tab.Screen name="Locacoes" component={LocacoesScreen} options={{ title: 'Locações' }} />
      <Tab.Screen name="Estoque" component={EstoqueScreen} options={{ title: 'Estoque' }} />
      <Tab.Screen name="Clientes" component={ClientesScreen} options={{ title: 'Clientes' }} />
      <Tab.Screen name="Financeiro" component={FinanceiroScreen} options={{ title: 'Financeiro' }} />
    </Tab.Navigator>
  );
}

export default function RootNavigator() {
  const scheme = useColorScheme();
  const colors = getColors(scheme);
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.paper },
        headerShadowVisible: false,
        headerTintColor: colors.ink,
        headerTitleStyle: { fontFamily: fonts.displaySemi, fontSize: 17 },
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: colors.paper },
      }}
    >
      <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false }} />
      <Stack.Screen
        name="LocacaoForm"
        component={LocacaoFormScreen}
        options={({ route }) => ({ title: route.params?.locacaoId ? 'Editar locação' : 'Nova locação' })}
      />
      <Stack.Screen name="LocacaoDetalhe" component={LocacaoDetalheScreen} options={{ title: 'Locação' }} />
      <Stack.Screen name="PagamentoForm" component={PagamentoFormScreen} options={{ title: 'Registrar pagamento' }} />
      <Stack.Screen
        name="ProdutoForm"
        component={ProdutoFormScreen}
        options={({ route }) => ({ title: route.params?.produtoId ? 'Editar produto' : 'Novo produto' })}
      />
      <Stack.Screen
        name="ClienteForm"
        component={ClienteFormScreen}
        options={({ route }) => ({ title: route.params?.clienteId ? 'Editar cliente' : 'Novo cliente' })}
      />
      <Stack.Screen name="ClienteDetalhe" component={ClienteDetalheScreen} options={{ title: 'Cliente' }} />
      <Stack.Screen name="DespesaForm" component={DespesaFormScreen} options={{ title: 'Nova despesa' }} />
    </Stack.Navigator>
  );
}
