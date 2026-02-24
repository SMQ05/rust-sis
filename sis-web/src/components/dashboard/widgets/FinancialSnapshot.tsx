import React from 'react';
import {
  Box,
  Card,
  CardContent,
  CardHeader,
  Typography,
  IconButton,
  Skeleton,
  Button,
  List,
  ListItem,
  ListItemText,
} from '@mui/material';
import { OpenInNew } from '@mui/icons-material';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip, Legend } from 'recharts';
import { useNavigate } from 'react-router-dom';
import type { FinancialSnapshot as FinancialSnapshotType } from '../../../types/dashboard';

interface FinancialSnapshotProps {
  data?: FinancialSnapshotType;
  loading?: boolean;
}

const FinancialSnapshotWidget: React.FC<FinancialSnapshotProps> = ({ data, loading }) => {
  const navigate = useNavigate();

  if (loading) {
    return (
      <Card sx={{ borderRadius: 3, height: '100%' }}>
        <CardContent>
          <Skeleton variant="text" width="40%" height={28} />
          <Skeleton variant="circular" width={160} height={160} sx={{ mt: 2, mx: 'auto' }} />
        </CardContent>
      </Card>
    );
  }

  const donutData = data?.donutData || [];

  return (
    <Card sx={{ borderRadius: 3, height: '100%' }}>
      <CardHeader
        title={
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            Financial Snapshot
          </Typography>
        }
        subheader="Aggregate – no individual ledgers"
        action={
          <IconButton size="small" onClick={() => navigate('/school-overview/fees')}>
            <OpenInNew fontSize="small" />
          </IconButton>
        }
        sx={{ pb: 0 }}
      />
      <CardContent sx={{ pt: 1 }}>
        {/* Donut chart */}
        <Box sx={{ height: 180, position: 'relative' }}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={donutData}
                cx="50%"
                cy="50%"
                innerRadius={55}
                outerRadius={75}
                paddingAngle={3}
                dataKey="value"
                strokeWidth={0}
              >
                {donutData.map((entry, index) => (
                  <Cell key={index} fill={entry.color} />
                ))}
              </Pie>
              <RechartsTooltip
                formatter={(value: number) => `$${value.toLocaleString()}`}
                contentStyle={{
                  borderRadius: 8,
                  border: 'none',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                  fontSize: 12,
                }}
              />
              <Legend
                verticalAlign="bottom"
                iconType="circle"
                iconSize={8}
                wrapperStyle={{ fontSize: 12 }}
              />
            </PieChart>
          </ResponsiveContainer>
          {/* Center label */}
          <Box
            sx={{
              position: 'absolute',
              top: '45%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              textAlign: 'center',
            }}
          >
            <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1 }}>
              {data?.paidPercent?.toFixed(0) || 0}%
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.6rem' }}>
              Collected
            </Typography>
          </Box>
        </Box>

        {/* Summary numbers */}
        <Box
          sx={{
            display: 'flex',
            gap: 2,
            justifyContent: 'center',
            mt: 1,
            mb: 2,
          }}
        >
          <Box sx={{ textAlign: 'center' }}>
            <Typography variant="h6" sx={{ fontWeight: 700, color: 'success.main', fontSize: '1rem' }}>
              ${((data?.totalPaid || 0) / 1000).toFixed(0)}k
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              Paid
            </Typography>
          </Box>
          <Box sx={{ textAlign: 'center' }}>
            <Typography variant="h6" sx={{ fontWeight: 700, color: 'warning.main', fontSize: '1rem' }}>
              ${((data?.totalOutstanding || 0) / 1000).toFixed(0)}k
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              Outstanding
            </Typography>
          </Box>
        </Box>

        {/* Top delinquent families */}
        <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', mb: 0.5, display: 'block' }}>
          Top Outstanding Families
        </Typography>
        <List dense disablePadding>
          {data?.topDelinquent?.map((f) => (
            <ListItem key={f.familyId} disableGutters sx={{ py: 0.25 }}>
              <ListItemText
                primary={
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="caption" sx={{ fontWeight: 500 }}>
                      {f.anonymizedName}
                    </Typography>
                    <Typography variant="caption" sx={{ fontWeight: 600, color: 'error.main' }}>
                      ${f.amount.toLocaleString()}
                    </Typography>
                  </Box>
                }
              />
            </ListItem>
          ))}
        </List>

        <Button
          fullWidth
          size="small"
          variant="outlined"
          sx={{ mt: 1.5, textTransform: 'none', fontSize: '0.75rem' }}
          onClick={() => navigate('/school-overview/fees?action=bulk-invoice')}
        >
          Bulk Invoice
        </Button>
      </CardContent>
    </Card>
  );
};

export default FinancialSnapshotWidget;
