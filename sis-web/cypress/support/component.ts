import { mount } from 'cypress/react18';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';

// Create test query client
const createTestQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: 0,
        gcTime: 0,
      },
    },
  });

// Component test mount with providers
Cypress.Commands.add('mount', (component, options = {}) => {
  const queryClient = createTestQueryClient();
  const theme = createTheme();

  const wrapped = (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ThemeProvider theme={theme}>
          <CssBaseline />
          {component}
        </ThemeProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );

  return mount(wrapped, options);
});

// Example use:
// cy.mount(<MyComponent />)
