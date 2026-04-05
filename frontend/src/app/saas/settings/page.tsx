'use client';

import { useEffect, useState, useCallback } from 'react';
import { saasApi } from '@/lib/api/client';
import {
  Settings,
  Save,
  Loader2,
  Globe,
  Mail,
  Shield,
  CreditCard,
  Bell,
  Server,
  RefreshCw,
  AlertCircle,
  CheckCircle,
  ChevronRight,
  FileText,
  MessageSquare,
  Eye,
  EyeOff,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';

interface SystemSetting {
  id: string;
  category: string;
  key: string;
  value: string;
  description: string;
  value_type: string;
  is_sensitive: boolean;
  updated_at: string;
}

interface EmailTemplate {
  id: string;
  name: string;
  slug: string;
  subject: string;
  body_html: string;
  body_text: string;
  variables: string[];
  is_active: boolean;
  updated_at: string;
}

interface SmsTemplate {
  id: string;
  name: string;
  slug: string;
  body: string;
  variables: string[];
  is_active: boolean;
  updated_at: string;
}

interface TaxSettings {
  tax_enabled: boolean;
  tax_rate: number;
  tax_name: string;
  tax_number: string;
  tax_inclusive: boolean;
}

interface SettingsByCategory {
  [category: string]: SystemSetting[];
}

const categoryIcons: Record<string, React.ElementType> = {
  general: Globe,
  email: Mail,
  security: Shield,
  billing: CreditCard,
  notifications: Bell,
  system: Server,
};

const categoryLabels: Record<string, string> = {
  general: 'General',
  email: 'Email Configuration',
  security: 'Security',
  billing: 'Billing & Tax',
  notifications: 'Notifications',
  system: 'System',
};

export default function SettingsPage() {
  const [settings, setSettings] = useState<SettingsByCategory>({});
  const [emailTemplates, setEmailTemplates] = useState<EmailTemplate[]>([]);
  const [smsTemplates, setSmsTemplates] = useState<SmsTemplate[]>([]);
  const [taxSettings, setTaxSettings] = useState<TaxSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('settings');
  const [activeCategory, setActiveCategory] = useState('general');

  // Edited values tracking
  const [editedValues, setEditedValues] = useState<Record<string, string>>({});
  const [showSensitive, setShowSensitive] = useState<Record<string, boolean>>({});

  // Email template editing
  const [editingTemplate, setEditingTemplate] = useState<EmailTemplate | null>(null);
  const [showTemplateDialog, setShowTemplateDialog] = useState(false);
  const [templateForm, setTemplateForm] = useState({ subject: '', body_html: '', body_text: '' });
  const [savingTemplate, setSavingTemplate] = useState(false);

  const fetchSettings = useCallback(async () => {
    try {
      const data = await saasApi.get<SystemSetting[] | { settings: SystemSetting[] }>(
        '/saas/settings/list'
      );
      const settingsList = Array.isArray(data) ? data : (data.settings || []);

      // Group by category
      const grouped: SettingsByCategory = {};
      settingsList.forEach((s) => {
        const cat = s.category || 'general';
        if (!grouped[cat]) grouped[cat] = [];
        grouped[cat].push(s);
      });
      setSettings(grouped);

      // Set initial category
      const cats = Object.keys(grouped);
      if (cats.length > 0 && !cats.includes(activeCategory)) {
        setActiveCategory(cats[0]);
      }
    } catch (err) {
      console.error('Failed to fetch settings:', err);
    }
  }, [activeCategory]);

  const fetchEmailTemplates = useCallback(async () => {
    try {
      const data = await saasApi.get<EmailTemplate[] | { templates: EmailTemplate[] }>(
        '/saas/email-templates'
      );
      const list = Array.isArray(data) ? data : (data.templates || []);
      setEmailTemplates(list);
    } catch (err) {
      console.error('Failed to fetch email templates:', err);
    }
  }, []);

  const fetchSmsTemplates = useCallback(async () => {
    try {
      const data = await saasApi.get<SmsTemplate[] | { templates: SmsTemplate[] }>(
        '/saas/sms-templates'
      );
      const list = Array.isArray(data) ? data : (data.templates || []);
      setSmsTemplates(list);
    } catch (err) {
      console.error('Failed to fetch SMS templates:', err);
    }
  }, []);

  const fetchTaxSettings = useCallback(async () => {
    try {
      const data = await saasApi.get<TaxSettings>('/saas/tax-settings');
      setTaxSettings(data);
    } catch (err) {
      console.error('Failed to fetch tax settings:', err);
    }
  }, []);

  useEffect(() => {
    const loadAll = async () => {
      setLoading(true);
      await Promise.all([
        fetchSettings(),
        fetchEmailTemplates(),
        fetchSmsTemplates(),
        fetchTaxSettings(),
      ]);
      setLoading(false);
    };
    loadAll();
  }, [fetchSettings, fetchEmailTemplates, fetchSmsTemplates, fetchTaxSettings]);

  const handleSettingChange = (key: string, value: string) => {
    setEditedValues((prev) => ({ ...prev, [key]: value }));
  };

  const getSettingValue = (setting: SystemSetting): string => {
    if (editedValues[`${setting.category}:${setting.key}`] !== undefined) {
      return editedValues[`${setting.category}:${setting.key}`];
    }
    return setting.value;
  };

  const handleSaveSettings = async () => {
    if (Object.keys(editedValues).length === 0) return;
    try {
      setSaving(true);
      setError('');

      const updates = Object.entries(editedValues).map(([compositeKey, value]) => {
        const [category, key] = compositeKey.split(':');
        return { category, key, value };
      });

      await saasApi.put('/saas/settings/bulk-update', { settings: updates });
      setEditedValues({});
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
      fetchSettings();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTaxSettings = async () => {
    if (!taxSettings) return;
    try {
      setSaving(true);
      setError('');
      await saasApi.put('/saas/tax-settings', taxSettings);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save tax settings');
    } finally {
      setSaving(false);
    }
  };

  const openTemplateEditor = (template: EmailTemplate) => {
    setEditingTemplate(template);
    setTemplateForm({
      subject: template.subject,
      body_html: template.body_html,
      body_text: template.body_text,
    });
    setShowTemplateDialog(true);
  };

  const handleSaveTemplate = async () => {
    if (!editingTemplate) return;
    try {
      setSavingTemplate(true);
      await saasApi.put(`/saas/email-templates/${editingTemplate.id}`, templateForm);
      setShowTemplateDialog(false);
      fetchEmailTemplates();
    } catch (err) {
      console.error('Failed to save template:', err);
    } finally {
      setSavingTemplate(false);
    }
  };

  const toggleSensitive = (key: string) => {
    setShowSensitive((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const categories = Object.keys(settings);
  const hasEdits = Object.keys(editedValues).length > 0;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
          <p className="text-sm text-slate-500 mt-1">
            Configure platform settings, templates, and billing
          </p>
        </div>
        {saveSuccess && (
          <Badge className="bg-green-100 text-green-700 h-8">
            <CheckCircle className="w-4 h-4 mr-1" /> Settings saved
          </Badge>
        )}
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded-lg text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4" />
          {error}
        </div>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="settings">
            <Settings className="w-4 h-4 mr-2" />
            System Settings
          </TabsTrigger>
          <TabsTrigger value="tax">
            <CreditCard className="w-4 h-4 mr-2" />
            Tax
          </TabsTrigger>
          <TabsTrigger value="email-templates">
            <Mail className="w-4 h-4 mr-2" />
            Email Templates
          </TabsTrigger>
          <TabsTrigger value="sms-templates">
            <MessageSquare className="w-4 h-4 mr-2" />
            SMS Templates
          </TabsTrigger>
        </TabsList>

        {/* System Settings Tab */}
        <TabsContent value="settings" className="mt-4">
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            {/* Category navigation */}
            <div className="space-y-1">
              {categories.map((cat) => {
                const Icon = categoryIcons[cat] || Settings;
                return (
                  <button
                    key={cat}
                    onClick={() => setActiveCategory(cat)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors text-left ${
                      activeCategory === cat
                        ? 'bg-blue-50 text-blue-700'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4 flex-shrink-0" />
                    {categoryLabels[cat] || cat}
                    <ChevronRight className="w-4 h-4 ml-auto text-slate-400" />
                  </button>
                );
              })}
            </div>

            {/* Settings form */}
            <div className="lg:col-span-3">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="text-lg">
                    {categoryLabels[activeCategory] || activeCategory}
                  </CardTitle>
                  {hasEdits && (
                    <Button onClick={handleSaveSettings} disabled={saving} size="sm">
                      {saving ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      ) : (
                        <Save className="w-4 h-4 mr-2" />
                      )}
                      Save Changes
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="space-y-4">
                  {(settings[activeCategory] || []).map((setting) => {
                    const compositeKey = `${setting.category}:${setting.key}`;
                    const currentValue = getSettingValue(setting);

                    return (
                      <div key={compositeKey} className="space-y-1.5">
                        <div className="flex items-center gap-2">
                          <label className="text-sm font-medium text-slate-700">
                            {setting.key
                              .replace(/_/g, ' ')
                              .replace(/\b\w/g, (c) => c.toUpperCase())}
                          </label>
                          {setting.is_sensitive && (
                            <Badge variant="secondary" className="text-xs">
                              Sensitive
                            </Badge>
                          )}
                        </div>
                        {setting.description && (
                          <p className="text-xs text-slate-500">{setting.description}</p>
                        )}

                        {setting.value_type === 'boolean' ? (
                          <div className="flex items-center gap-2">
                            <Switch
                              checked={currentValue === 'true'}
                              onCheckedChange={(checked) =>
                                handleSettingChange(compositeKey, String(checked))
                              }
                            />
                            <span className="text-sm text-slate-600">
                              {currentValue === 'true' ? 'Enabled' : 'Disabled'}
                            </span>
                          </div>
                        ) : setting.value_type === 'text' || (currentValue && currentValue.length > 100) ? (
                          <textarea
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                            rows={3}
                            value={currentValue}
                            onChange={(e) =>
                              handleSettingChange(compositeKey, e.target.value)
                            }
                          />
                        ) : (
                          <div className="relative">
                            <Input
                              type={
                                setting.is_sensitive && !showSensitive[compositeKey]
                                  ? 'password'
                                  : setting.value_type === 'number'
                                  ? 'number'
                                  : 'text'
                              }
                              value={currentValue}
                              onChange={(e) =>
                                handleSettingChange(compositeKey, e.target.value)
                              }
                            />
                            {setting.is_sensitive && (
                              <button
                                type="button"
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                onClick={() => toggleSensitive(compositeKey)}
                              >
                                {showSensitive[compositeKey] ? (
                                  <EyeOff className="w-4 h-4" />
                                ) : (
                                  <Eye className="w-4 h-4" />
                                )}
                              </button>
                            )}
                          </div>
                        )}

                        {editedValues[compositeKey] !== undefined && (
                          <p className="text-xs text-blue-600">Modified – unsaved</p>
                        )}
                      </div>
                    );
                  })}

                  {(!settings[activeCategory] || settings[activeCategory].length === 0) && (
                    <div className="text-center py-8 text-slate-500">
                      <Settings className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                      <p>No settings in this category</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* Tax Settings Tab */}
        <TabsContent value="tax" className="mt-4">
          <Card className="max-w-2xl">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg">Tax Configuration</CardTitle>
              <Button onClick={handleSaveTaxSettings} disabled={saving} size="sm">
                {saving ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Save className="w-4 h-4 mr-2" />
                )}
                Save Tax Settings
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {taxSettings ? (
                <>
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="text-sm font-medium text-slate-700">
                        Enable Tax
                      </label>
                      <p className="text-xs text-slate-500">
                        Apply tax to all subscription invoices
                      </p>
                    </div>
                    <Switch
                      checked={taxSettings.tax_enabled}
                      onCheckedChange={(checked) =>
                        setTaxSettings((prev) =>
                          prev ? { ...prev, tax_enabled: checked } : prev
                        )
                      }
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-slate-700">Tax Name</label>
                    <Input
                      placeholder="e.g. VAT, GST, Sales Tax"
                      value={taxSettings.tax_name}
                      onChange={(e) =>
                        setTaxSettings((prev) =>
                          prev ? { ...prev, tax_name: e.target.value } : prev
                        )
                      }
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-slate-700">Tax Rate (%)</label>
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      step={0.01}
                      value={taxSettings.tax_rate}
                      onChange={(e) =>
                        setTaxSettings((prev) =>
                          prev
                            ? { ...prev, tax_rate: parseFloat(e.target.value) || 0 }
                            : prev
                        )
                      }
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-slate-700">
                      Tax Registration Number
                    </label>
                    <Input
                      placeholder="Tax ID / Registration number"
                      value={taxSettings.tax_number}
                      onChange={(e) =>
                        setTaxSettings((prev) =>
                          prev ? { ...prev, tax_number: e.target.value } : prev
                        )
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <label className="text-sm font-medium text-slate-700">
                        Tax Inclusive Pricing
                      </label>
                      <p className="text-xs text-slate-500">
                        Plan prices already include tax
                      </p>
                    </div>
                    <Switch
                      checked={taxSettings.tax_inclusive}
                      onCheckedChange={(checked) =>
                        setTaxSettings((prev) =>
                          prev ? { ...prev, tax_inclusive: checked } : prev
                        )
                      }
                    />
                  </div>
                </>
              ) : (
                <div className="text-center py-8 text-slate-500">
                  <CreditCard className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                  <p>Tax settings not configured</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Email Templates Tab */}
        <TabsContent value="email-templates" className="mt-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {emailTemplates.map((template) => (
              <Card key={template.id} className="hover:shadow-md transition-shadow">
                <CardContent className="pt-5">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Mail className="w-4 h-4 text-blue-500" />
                      <h3 className="text-sm font-semibold text-slate-900">
                        {template.name}
                      </h3>
                    </div>
                    <Badge
                      variant={template.is_active ? 'default' : 'secondary'}
                      className="text-xs"
                    >
                      {template.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-500 mb-1">{template.slug}</p>
                  <p className="text-sm text-slate-600 line-clamp-1 mb-3">
                    Subject: {template.subject}
                  </p>
                  {template.variables && template.variables.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-3">
                      {template.variables.slice(0, 4).map((v) => (
                        <Badge key={v} variant="secondary" className="text-xs">
                          {`{{${v}}}`}
                        </Badge>
                      ))}
                      {template.variables.length > 4 && (
                        <Badge variant="secondary" className="text-xs">
                          +{template.variables.length - 4} more
                        </Badge>
                      )}
                    </div>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={() => openTemplateEditor(template)}
                  >
                    <FileText className="w-4 h-4 mr-2" />
                    Edit Template
                  </Button>
                </CardContent>
              </Card>
            ))}
            {emailTemplates.length === 0 && (
              <div className="col-span-full text-center py-12 text-slate-500">
                <Mail className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                <p>No email templates configured</p>
              </div>
            )}
          </div>
        </TabsContent>

        {/* SMS Templates Tab */}
        <TabsContent value="sms-templates" className="mt-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {smsTemplates.map((template) => (
              <Card key={template.id} className="hover:shadow-md transition-shadow">
                <CardContent className="pt-5">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <MessageSquare className="w-4 h-4 text-green-500" />
                      <h3 className="text-sm font-semibold text-slate-900">
                        {template.name}
                      </h3>
                    </div>
                    <Badge
                      variant={template.is_active ? 'default' : 'secondary'}
                      className="text-xs"
                    >
                      {template.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-500 mb-2">{template.slug}</p>
                  <p className="text-sm text-slate-600 line-clamp-3 bg-slate-50 rounded p-2 mb-3">
                    {template.body}
                  </p>
                  {template.variables && template.variables.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {template.variables.map((v) => (
                        <Badge key={v} variant="secondary" className="text-xs">
                          {`{{${v}}}`}
                        </Badge>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
            {smsTemplates.length === 0 && (
              <div className="col-span-full text-center py-12 text-slate-500">
                <MessageSquare className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                <p>No SMS templates configured</p>
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Email Template Editor Dialog */}
      <Dialog open={showTemplateDialog} onOpenChange={setShowTemplateDialog}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Email Template: {editingTemplate?.name}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700">Subject</label>
              <Input
                value={templateForm.subject}
                onChange={(e) =>
                  setTemplateForm((prev) => ({ ...prev, subject: e.target.value }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700">HTML Body</label>
              <textarea
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 resize-vertical"
                rows={12}
                value={templateForm.body_html}
                onChange={(e) =>
                  setTemplateForm((prev) => ({ ...prev, body_html: e.target.value }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700">
                Plain Text Body (fallback)
              </label>
              <textarea
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 resize-vertical"
                rows={6}
                value={templateForm.body_text}
                onChange={(e) =>
                  setTemplateForm((prev) => ({ ...prev, body_text: e.target.value }))
                }
              />
            </div>

            {editingTemplate?.variables && editingTemplate.variables.length > 0 && (
              <div className="bg-slate-50 rounded-lg p-3">
                <p className="text-xs font-medium text-slate-700 mb-2">
                  Available Variables:
                </p>
                <div className="flex flex-wrap gap-1">
                  {editingTemplate.variables.map((v) => (
                    <Badge key={v} variant="secondary" className="text-xs font-mono">
                      {`{{${v}}}`}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowTemplateDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveTemplate} disabled={savingTemplate}>
              {savingTemplate && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Save Template
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
