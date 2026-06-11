import { Redirect } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';
import { View, ActivityIndicator } from 'react-native';

export default function Index() {
  const { isAuthenticated, isLoading, redirectRoute } = useAuth();

  if (isLoading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FAFAF5' }}>
        <ActivityIndicator size="large" color="#0077B6" />
      </View>
    );
  }

  return isAuthenticated
    ? <Redirect href={redirectRoute as any} />
    : <Redirect href="/login" />;
}
