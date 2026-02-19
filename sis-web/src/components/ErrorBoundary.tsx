import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Box, Typography, Paper, Button } from '@mui/material';

interface Props {
    children: ReactNode;
}

interface State {
    hasError: boolean;
    error: Error | null;
    errorInfo: ErrorInfo | null;
}

class ErrorBoundary extends Component<Props, State> {
    public state: State = {
        hasError: false,
        error: null,
        errorInfo: null,
    };

    public static getDerivedStateFromError(error: Error): State {
        // Update state so the next render will show the fallback UI.
        return { hasError: true, error, errorInfo: null };
    }

    public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        console.error("Uncaught error:", error, errorInfo);
        this.setState({
            error,
            errorInfo,
        });
    }

    public render() {
        if (this.state.hasError) {
            return (
                <Box
                    sx={{
                        display: 'flex',
                        justifyContent: 'center',
                        alignItems: 'center',
                        minHeight: '100vh',
                        backgroundColor: '#f5f5f5',
                        p: 3,
                    }}
                >
                    <Paper
                        elevation={3}
                        sx={{
                            p: 4,
                            maxWidth: 800,
                            width: '100%',
                            bgcolor: '#fff0f0',
                            border: '1px solid #ffcdd2',
                        }}
                    >
                        <Typography variant="h4" color="error" gutterBottom>
                            Something went wrong
                        </Typography>
                        <Typography variant="body1" paragraph>
                            The application encountered an unexpected error.
                        </Typography>

                        {this.state.error && (
                            <Box
                                component="pre"
                                sx={{
                                    mt: 2,
                                    p: 2,
                                    bgcolor: 'rgba(0,0,0,0.05)',
                                    overflow: 'auto',
                                    fontFamily: 'monospace',
                                    fontSize: '0.875rem',
                                    border: '1px solid #ddd',
                                    borderRadius: 1,
                                }}
                            >
                                <strong>Error:</strong> {this.state.error.toString()}
                                {this.state.errorInfo && (
                                    <>
                                        <br />
                                        <br />
                                        <strong>Stack Trace:</strong>
                                        {this.state.errorInfo.componentStack}
                                    </>
                                )}
                            </Box>
                        )}

                        <Button
                            variant="contained"
                            color="primary"
                            onClick={() => window.location.reload()}
                            sx={{ mt: 3 }}
                        >
                            Reload Application
                        </Button>
                    </Paper>
                </Box>
            );
        }

        return this.props.children;
    }
}

export default ErrorBoundary;
