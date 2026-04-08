import { AppProvider } from './state/AppProvider';
import { RootScreen } from './screens/RootScreen';

export default function App() {
  return (
    <AppProvider>
      <RootScreen />
    </AppProvider>
  );
}
