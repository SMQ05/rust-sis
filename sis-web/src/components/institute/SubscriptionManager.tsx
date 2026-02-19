import { useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Button,
  Grid,
  Chip,
  LinearProgress,
  Paper,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Radio,
  RadioGroup,
  FormControlLabel,
  FormControl,
  Divider,
  Alert,
  Skeleton,
} from '@mui/material';
import {
  CheckCircle,
  Cancel,
  Star,
  Upgrade,
  CalendarMonth,
  School,
  People,
  Storage,
} from '@mui/icons-material';
import { useSubscription, useUpgradeSubscription } from '../../hooks/useInstituteData';

const PLANS = [
  {
    id: 'free',
    name: 'Free',
    price: 0,
    description: 'Basic features for small schools',
    maxSchools: 1,
    maxUsers: 50,
    features: [
      'Up to 50 users',
      'Single school',
      'Basic attendance',
      'Grade management',
      'Parent portal',
    ],
    notIncluded: [
      'Multi-campus support',
      'Advanced analytics',
      'API access',
      'Priority support',
    ],
  },
  {
    id: 'basic',
    name: 'Basic',
    price: 99,
    description: 'Perfect for growing schools',
    maxSchools: 1,
    maxUsers: 500,
    features: [
      'Up to 500 users',
      'Single school',
      'Full attendance system',
      'Grade management',
      'Parent & student portals',
      'Basic reporting',
      'Email support',
    ],
    notIncluded: [
      'Multi-campus support',
      'Advanced analytics',
      'API access',
    ],
  },
  {
    id: 'premium',
    name: 'Premium',
    price: 299,
    description: 'For established institutions',
    maxSchools: 5,
    maxUsers: 2000,
    features: [
      'Up to 2000 users',
      'Up to 5 schools',
      'Multi-campus support',
      'Advanced analytics',
      'Full reporting suite',
      'API access',
      'Priority support',
      'Custom integrations',
    ],
    notIncluded: [],
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    price: null,
    description: 'For large educational groups',
    maxSchools: 'Unlimited',
    maxUsers: 'Unlimited',
    features: [
      'Unlimited users',
      'Unlimited schools',
      'White-label solution',
      'Custom development',
      'Dedicated account manager',
      'SLA guarantee',
      'On-premise deployment option',
    ],
    notIncluded: [],
  },
];

export default function SubscriptionManager() {
  const { data: subscription, isLoading } = useSubscription();
  const upgradeSubscription = useUpgradeSubscription();
  
  const [openUpgradeDialog, setOpenUpgradeDialog] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState('');

  const handleUpgrade = async () => {
    if (!selectedPlan) return;
    await upgradeSubscription.mutateAsync(selectedPlan);
    setOpenUpgradeDialog(false);
    setSelectedPlan('');
  };

  const getUsagePercentage = (current: number, max: number) => {
    return Math.min((current / max) * 100, 100);
  };

  const getPlanColor = (planId: string) => {
    switch (planId) {
      case 'free': return 'default';
      case 'basic': return 'info';
      case 'premium': return 'primary';
      case 'enterprise': return 'secondary';
      default: return 'default';
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent>
          <Skeleton variant="text" width="40%" height={40} />
          <Skeleton variant="rectangular" height={200} sx={{ mt: 2 }} />
        </CardContent>
      </Card>
    );
  }

  const currentPlan = PLANS.find(p => p.id === subscription?.plan) || PLANS[0];

  return (
    <Box>
      <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Star color="primary" />
        Subscription Management
      </Typography>

      {/* Current Subscription Card */}
      <Card sx={{ mb: 3, bgcolor: 'primary.50' }}>
        <CardContent>
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, md: 6 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
                <Chip 
                  color={getPlanColor(subscription?.plan || 'free') as 'default' | 'info' | 'primary' | 'secondary'}
                  label={currentPlan.name}
                  size="large"
                  sx={{ fontSize: '1rem', fontWeight: 'bold', py: 1 }}
                />
                <Chip 
                  color={subscription?.status === 'active' ? 'success' : 'warning'}
                  label={subscription?.status?.toUpperCase()}
                />
              </Box>
              <Typography variant="body2" color="text.secondary" gutterBottom>
                {currentPlan.description}
              </Typography>
              <Typography variant="h4" fontWeight="bold">
                ${currentPlan.price !== null ? currentPlan.price : 'Custom'}
                {currentPlan.price !== null && <Typography component="span" variant="body2" color="text.secondary">/month</Typography>}
              </Typography>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                <CalendarMonth fontSize="small" color="action" />
                <Typography variant="body2">
                  <strong>Period:</strong> {new Date(subscription?.startDate || '').toLocaleDateString()} - {new Date(subscription?.endDate || '').toLocaleDateString()}
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                <Storage fontSize="small" color="action" />
                <Typography variant="body2">
                  <strong>Billing:</strong> {subscription?.billingCycle === 'annual' ? 'Annual (Save 20%)' : 'Monthly'}
                </Typography>
              </Box>
              {subscription?.plan !== 'enterprise' && (
                <Button
                  variant="contained"
                  startIcon={<Upgrade />}
                  onClick={() => setOpenUpgradeDialog(true)}
                >
                  Upgrade Plan
                </Button>
              )}
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {/* Usage Stats */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper sx={{ p: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
              <Typography variant="subtitle2" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <School fontSize="small" />
                Schools
              </Typography>
              <Typography variant="body2">
                {subscription?.features?.find(f => f.name === 'schools')?.limit || 1} / {currentPlan.maxSchools}
              </Typography>
            </Box>
            <LinearProgress 
              variant="determinate" 
              value={getUsagePercentage(
                subscription?.features?.find(f => f.name === 'schools')?.limit || 1,
                typeof currentPlan.maxSchools === 'number' ? currentPlan.maxSchools : 100
              )}
              sx={{ height: 8, borderRadius: 4 }}
            />
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper sx={{ p: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
              <Typography variant="subtitle2" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <People fontSize="small" />
                Users
              </Typography>
              <Typography variant="body2">
                {subscription?.features?.find(f => f.name === 'users')?.limit || 1} / {currentPlan.maxUsers}
              </Typography>
            </Box>
            <LinearProgress 
              variant="determinate" 
              value={getUsagePercentage(
                subscription?.features?.find(f => f.name === 'users')?.limit || 1,
                typeof currentPlan.maxUsers === 'number' ? currentPlan.maxUsers : 100
              )}
              sx={{ height: 8, borderRadius: 4 }}
            />
          </Paper>
        </Grid>
      </Grid>

      {/* Feature List */}
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="subtitle1" gutterBottom>
          Current Plan Features
        </Typography>
        <Grid container spacing={2}>
          {currentPlan.features.map((feature, index) => (
            <Grid size={{ xs: 12, sm: 6 }} key={index}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CheckCircle color="success" fontSize="small" />
                <Typography variant="body2">{feature}</Typography>
              </Box>
            </Grid>
          ))}
          {currentPlan.notIncluded.map((feature, index) => (
            <Grid size={{ xs: 12, sm: 6 }} key={`not-${index}`}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Cancel color="disabled" fontSize="small" />
                <Typography variant="body2" color="text.secondary">{feature}</Typography>
              </Box>
            </Grid>
          ))}
        </Grid>
      </Paper>

      {/* Upgrade Dialog */}
      <Dialog 
        open={openUpgradeDialog} 
        onClose={() => setOpenUpgradeDialog(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>Upgrade Your Plan</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            {PLANS.filter(p => p.id !== subscription?.plan).map((plan) => (
              <Grid size={{ xs: 12, sm: 6 }} key={plan.id}>
                <Paper 
                  variant="outlined" 
                  sx={{ 
                    p: 2, 
                    cursor: 'pointer',
                    borderColor: selectedPlan === plan.id ? 'primary.main' : 'divider',
                    borderWidth: selectedPlan === plan.id ? 2 : 1,
                  }}
                  onClick={() => setSelectedPlan(plan.id)}
                >
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                    <Typography variant="h6">{plan.name}</Typography>
                    <Radio checked={selectedPlan === plan.id} />
                  </Box>
                  <Typography variant="h5" fontWeight="bold" gutterBottom>
                    ${plan.price !== null ? plan.price : 'Custom'}
                    {plan.price !== null && <Typography component="span" variant="body2" color="text.secondary">/mo</Typography>}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    {plan.description}
                  </Typography>
                  <Divider sx={{ my: 1 }} />
                  <List dense>
                    {plan.features.slice(0, 4).map((feature, idx) => (
                      <ListItem key={idx} disablePadding>
                        <ListItemIcon sx={{ minWidth: 32 }}>
                          <CheckCircle color="success" fontSize="small" />
                        </ListItemIcon>
                        <ListItemText primary={feature} primaryTypographyProps={{ variant: 'body2' }} />
                      </ListItem>
                    ))}
                  </List>
                </Paper>
              </Grid>
            ))}
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenUpgradeDialog(false)}>Cancel</Button>
          <Button 
            variant="contained" 
            disabled={!selectedPlan}
            onClick={handleUpgrade}
          >
            Continue to Payment
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
