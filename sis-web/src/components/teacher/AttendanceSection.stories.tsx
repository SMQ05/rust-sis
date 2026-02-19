import type { Meta, StoryObj } from '@storybook/react';
import AttendanceSection from './AttendanceSection';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      staleTime: 0,
    },
  },
});

const theme = createTheme();

const withProviders = (Story: React.ComponentType) => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Story />
    </ThemeProvider>
  </QueryClientProvider>
);

const meta = {
  title: 'Teacher/AttendanceSection',
  component: AttendanceSection,
  decorators: [withProviders],
  parameters: {
    layout: 'fullscreen',
    chromatic: {
      delay: 300,
    },
  },
  tags: ['autodocs'],
} satisfies Meta<typeof AttendanceSection>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  parameters: {
    msw: {
      handlers: [],
    },
  },
};

export const Loading: Story = {
  parameters: {
    msw: {
      handlers: [],
    },
  },
  play: async () => {
    // Simulate loading state
    await new Promise((resolve) => setTimeout(resolve, 100));
  },
};

export const WithNoClassSelected: Story = {
  parameters: {
    msw: {
      handlers: [],
    },
  },
};
};
