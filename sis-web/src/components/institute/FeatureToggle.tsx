import { useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Switch,
  FormControlLabel,
  Grid,
  Chip,
  IconButton,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  Divider,
  Tooltip,
  Skeleton,
} from '@mui/material';
import {
  ToggleOn,
  School,
  Settings,
  ExpandMore,
  ExpandLess,
} from '@mui/icons-material';
import { useFeatureToggles, useUpdateFeatureToggle } from '../../hooks/useInstituteData';
import type { FeatureToggle } from '../../types/institute';

const CATEGORY_COLORS: Record<string, 'primary' | 'secondary' | 'success' | 'info' | 'warning'> = {
  academic: 'primary',
  communication: 'secondary',
  finance: 'success',
  hr: 'info',
  analytics: 'warning',
};

export default function FeatureToggleManager() {
  const { data: features, isLoading } = useFeatureToggles();
  const updateFeatureToggle = useUpdateFeatureToggle();
  
  const [expandedFeature, setExpandedFeature] = useState<string | null>(null);
  const [selectedFeature, setSelectedFeature] = useState<FeatureToggle | null>(null);
  const [openDialog, setOpenDialog] = useState(false);
  const [schoolOverrides, setSchoolOverrides] = useState<Record<string, boolean>>({});

  const handleGlobalToggle = async (featureId: string, enabled: boolean) => {
    await updateFeatureToggle.mutateAsync({ featureId, enabled });
  };

  const handleOpenSchoolOverrides = (feature: FeatureToggle) => {
    setSelectedFeature(feature);
    const overrides: Record<string, boolean> = {};
    feature.schoolOverrides.forEach(so => {
      overrides[so.schoolId] = so.enabled;
    });
    setSchoolOverrides(overrides);
    setOpenDialog(true);
  };

  const handleSaveOverrides = async () => {
    if (!selectedFeature) return;
    
    const enabledSchoolIds = Object.entries(schoolOverrides)
      .filter(([, enabled]) => enabled)
      .map(([schoolId]) => schoolId);
    
    await updateFeatureToggle.mutateAsync({
      featureId: selectedFeature.id,
      enabled: selectedFeature.globalEnabled,
      schoolIds: enabledSchoolIds,
    });
    setOpenDialog(false);
    setSelectedFeature(null);
  };

  const groupedFeatures = features?.reduce((acc, feature) => {
    if (!acc[feature.category]) {
      acc[feature.category] = [];
    }
    acc[feature.category].push(feature);
    return acc;
  }, {} as Record<string, FeatureToggle[]>);

  if (isLoading) {
    return (
      <Card>
        <CardContent>
          <Skeleton variant="text" width="40%" height={40} />
          <Skeleton variant="rectangular" height={300} sx={{ mt: 2 }} />
        </CardContent>
      </Card>
    );
  }

  return (
    <Box>
      <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <ToggleOn color="primary" />
        Feature Management
      </Typography>

      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Enable or disable features globally or configure per-school access. Changes take effect immediately.
      </Typography>

      {groupedFeatures && Object.entries(groupedFeatures).map(([category, categoryFeatures]) => (
        <Paper key={category} variant="outlined" sx={{ mb: 3 }}>
          <Box sx={{ p: 2, bgcolor: 'grey.50', borderBottom: '1px solid', borderColor: 'divider' }}>
            <Typography variant="subtitle1" fontWeight="bold" sx={{ textTransform: 'capitalize' }}>
              {category} Features
            </Typography>
          </Box>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Feature</TableCell>
                  <TableCell>Description</TableCell>
                  <TableCell>School Overrides</TableCell>
                  <TableCell align="right">Status</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {categoryFeatures.map((feature) => (
                  <TableRow key={feature.id} hover>
                    <TableCell>
                      <Typography variant="body2" fontWeight="medium">
                        {feature.name}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" color="text.secondary">
                        {feature.description}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      {feature.schoolOverrides.length > 0 ? (
                        <Chip
                          size="small"
                          label={`${feature.schoolOverrides.filter(s => s.enabled).length}/${feature.schoolOverrides.length} schools`}
                          onClick={() => handleOpenSchoolOverrides(feature)}
                          clickable
                        />
                      ) : (
                        <Typography variant="body2" color="text.secondary">
                          Global only
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell align="right">
                      <FormControlLabel
                        control={
                          <Switch
                            size="small"
                            checked={feature.globalEnabled}
                            onChange={(e) => handleGlobalToggle(feature.id, e.target.checked)}
                          />
                        }
                        label={feature.globalEnabled ? 'Enabled' : 'Disabled'}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      ))}

      {/* School Overrides Dialog */}
      <Dialog 
        open={openDialog} 
        onClose={() => setOpenDialog(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <School color="primary" />
            School Access: {selectedFeature?.name}
          </Box>
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" gutterBottom>
            Configure which schools have access to this feature. This overrides the global setting.
          </Typography>
          <List>
            {selectedFeature?.schoolOverrides.map((school) => (
              <ListItem key={school.schoolId} divider>
                <ListItemText 
                  primary={school.schoolName}
                  secondary={schoolOverrides[school.schoolId] ? 'Enabled' : 'Disabled'}
                />
                <ListItemSecondaryAction>
                  <Switch
                    edge="end"
                    checked={schoolOverrides[school.schoolId] || false}
                    onChange={(e) => setSchoolOverrides({
                      ...schoolOverrides,
                      [school.schoolId]: e.target.checked,
                    })}
                  />
                </ListItemSecondaryAction>
              </ListItem>
            ))}
          </List>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDialog(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSaveOverrides}>
            Save Changes
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
