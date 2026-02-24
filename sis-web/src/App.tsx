import { useMemo } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router-dom';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { router } from './router';
import ErrorBoundary from './components/ErrorBoundary';
import { useThemeStore } from './stores/themeStore';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => {
        // Don't retry on 4xx errors (client errors like 404, 401, 403)
        // These won't self-resolve and just cause unnecessary delays
        if (error && typeof error === 'object' && 'response' in error) {
          const status = (error as any).response?.status;
          if (status && status >= 400 && status < 500) return false;
        }
        // Retry server/network errors once
        return failureCount < 1;
      },
      refetchOnWindowFocus: false,
    },
  },
});

function App() {
  const { mode, accentColor, highContrast } = useThemeStore();

  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode,
          primary: {
            main: accentColor || '#6366f1',
          },
          secondary: {
            main: '#ec4899',
          },
          ...(mode === 'dark'
            ? {
                background: {
                  default: '#0f0f23',
                  paper: '#1a1a2e',
                },
              }
            : {
                background: {
                  default: '#f8fafc',
                  paper: '#ffffff',
                },
              }),
        },
        typography: {
          fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
        },
        shape: {
          borderRadius: 8,
        },
        components: {
          MuiCard: {
            styleOverrides: {
              root: {
                backgroundImage: 'none',
                boxShadow:
                  mode === 'dark'
                    ? '0 1px 3px rgba(0,0,0,0.4)'
                    : '0 1px 3px rgba(0,0,0,0.08)',
              },
            },
          },
          MuiDrawer: {
            styleOverrides: {
              paper: {
                backgroundImage: 'none',
              },
            },
          },
          MuiAppBar: {
            styleOverrides: {
              root: {
                backgroundImage: 'none',
              },
            },
          },
          MuiButton: {
            styleOverrides: {
              root: {
                textTransform: 'none' as const,
                fontWeight: 600,
              },
            },
          },
        },
      }),
    [mode, accentColor, highContrast]
  );

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <ErrorBoundary>
          <RouterProvider router={router} />
        </ErrorBoundary>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
