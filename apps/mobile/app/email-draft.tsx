import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { colors, radii } from '@leadpilot/design-system';
import type { Lead } from '@leadpilot/shared-types';
import { useMobileAuth } from '../src/authContext';
import { MobileBadge, MobileButton, MobileCard, MobileError, MobileLoading, MobileNotice } from '../src/ui';

type TemplateItem = Awaited<ReturnType<ReturnType<typeof useMobileAuth>['api']['listTemplates']>>['items'][number];

export default function MobileEmailDraftScreen() {
  const { leadId } = useLocalSearchParams<{ leadId?: string }>();
  const { api } = useMobileAuth();
  const router = useRouter();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [lead, setLead] = useState<Lead | null>(null);
  const [channel, setChannel] = useState<'EMAIL' | 'WHATSAPP'>('EMAIL');
  const [tone, setTone] = useState<'FRIENDLY' | 'PROFESSIONAL' | 'FORMAL'>('FRIENDLY');
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [templateName, setTemplateName] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [rationale, setRationale] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  async function loadLead() {
    setLoading(true);
    setError(null);
    try {
      const [r, t] = await Promise.all([api.listLeads(), api.listTemplates().catch(() => ({ items: [] as TemplateItem[] }))]);
      setLeads(r.items);
      const target = (leadId ? r.items.find((l) => l.id === leadId) : r.items[0]) ?? null;
      setLead(target);
      setTemplates(t.items);
      if (!target) setError('Add at least one client lead before creating an email draft.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load leads');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadLead();
  }, [api, leadId]);

  async function generateMessage() {
    if (!lead) return;
    setBusy(true);
    setError(null);
    setNotice('');
    try {
      const res = await api.generateAiEmailDraft({ leadId: lead.id, channel, tone, goal: 'schedule consultation' });
      setSubject(res.subject);
      setBody(res.body);
      setRationale(res.rationale);
      setNotice('AI wrote a draft using saved client details. Review or improve it before sending.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate message');
    } finally {
      setBusy(false);
    }
  }

  async function improveMessage() {
    if (!body.trim()) {
      setError('Generate or write a message first, then tap Improve Message.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await api.rewriteAiDraft({
        channel,
        mode: 'IMPROVE',
        subject: subject.trim() || undefined,
        content: body.trim(),
        goal: 'schedule consultation',
      });
      setSubject(res.subject);
      setBody(res.body);
      setRationale(res.rationale);
      setNotice(`Message improved via ${res.provider} (${res.tokensUsed ?? 0} tokens).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to improve message');
    } finally {
      setBusy(false);
    }
  }

  async function submitForApproval() {
    const recipient = channel === 'WHATSAPP' ? lead?.phone || lead?.email : lead?.email;
    if (!lead || !recipient) {
      setError(
        channel === 'WHATSAPP'
          ? 'This client needs a phone number or email before creating a WhatsApp draft.'
          : 'This client needs an email address before creating an email draft.'
      );
      return;
    }
    if ((channel === 'EMAIL' && !subject.trim()) || !body.trim()) {
      setError(channel === 'EMAIL' ? 'Please add both a subject and a message body.' : 'Please add a message body.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const created = await api.createApprovalDraft({
        leadId: lead.id,
        channel,
        actionType: channel === 'WHATSAPP' ? 'WHATSAPP_SEND' : 'EMAIL_SEND',
        recipientAddress: recipient,
        subject: channel === 'WHATSAPP' ? undefined : subject.trim(),
        content: body.trim(),
        aiRationale: rationale || undefined,
      });
      setNotice(`${channel === 'WHATSAPP' ? 'WhatsApp' : 'Email'} draft saved! Nothing sends until you approve it on the Review screen.`);
      router.push(`/approval/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save draft');
    } finally {
      setBusy(false);
    }
  }

  async function saveTemplate() {
    if (!body.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const created = await api.createTemplate({
        name: templateName.trim() || `Saved Draft (${lead?.category ?? 'ALL'})`,
        channel: 'EMAIL',
        leadCategory: lead?.category ?? 'ALL',
        subjectTemplate: subject.trim() || undefined,
        bodyTemplate: body.trim(),
      });
      setTemplates((prev) => [created, ...prev]);
      setTemplateName('');
      setNotice(`Saved reusable template "${created.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save template');
    } finally {
      setBusy(false);
    }
  }

  if (loading && !lead) return <MobileLoading label="Preparing email writer..." />;
  if (error && !lead) return <MobileError message={error} onRetry={loadLead} />;

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Create Email Draft</Text>
      <Text style={styles.subtitle}>AI helps write your message using client preferences — nothing sends without your approval.</Text>

      {error ? <MobileNotice message={error} tone="error" /> : null}
      {notice ? <MobileNotice message={notice} /> : null}

      <MobileCard title={`Client: ${lead?.fullName ?? 'Lead'}`} subtitle={lead?.email ?? 'Missing email'}>
        {leads.length > 1 ? (
          <View style={styles.toneRow}>
            {leads.slice(0, 3).map((candidate) => (
              <View key={candidate.id} style={{ flex: 1 }}>
                <MobileButton
                  title={candidate.fullName.split(' ')[0]}
                  variant={lead?.id === candidate.id ? 'primary' : 'secondary'}
                  onPress={() => setLead(candidate)}
                />
              </View>
            ))}
          </View>
        ) : null}

        <Text style={styles.label}>Channel</Text>
        <View style={styles.toneRow}>
          <View style={{ flex: 1 }}>
            <MobileButton title="Email Draft" variant={channel === 'EMAIL' ? 'primary' : 'secondary'} onPress={() => setChannel('EMAIL')} />
          </View>
          <View style={{ flex: 1 }}>
            <MobileButton title="WhatsApp Draft" variant={channel === 'WHATSAPP' ? 'primary' : 'secondary'} onPress={() => setChannel('WHATSAPP')} />
          </View>
        </View>

        <Text style={styles.label}>Writing Style</Text>
        <View style={styles.toneRow}>
          {(
            [
              ['FRIENDLY', 'Friendly'],
              ['PROFESSIONAL', 'Balanced'],
              ['FORMAL', 'Formal'],
            ] as const
          ).map(([val, lbl]) => (
            <View key={val} style={{ flex: 1 }}>
              <MobileButton title={lbl} variant={tone === val ? 'primary' : 'secondary'} onPress={() => setTone(val)} />
            </View>
          ))}
        </View>

        <View style={styles.gap}>
          <MobileButton title={busy ? 'Writing...' : 'Generate Message'} disabled={busy} onPress={() => void generateMessage()} />
          <MobileButton title={busy ? 'Rewriting...' : 'Improve Message'} variant="secondary" disabled={busy || !body.trim()} onPress={() => void improveMessage()} />
        </View>
      </MobileCard>

      {rationale ? (
        <MobileCard title="Why AI Suggested This Wording">
          <MobileBadge label="EXPLAINABLE DRAFT" tone="cyan" />
          <Text style={styles.rationale}>{rationale}</Text>
        </MobileCard>
      ) : null}

      <MobileCard title="Edit Draft &amp; Review Before Sending">
        <View style={styles.gap}>
          <TextInput value={subject} onChangeText={setSubject} placeholder="Email Subject" placeholderTextColor={colors.textSubtle} style={styles.input} />
          <TextInput value={body} onChangeText={setBody} multiline numberOfLines={7} placeholder="Write or generate message..." placeholderTextColor={colors.textSubtle} style={styles.input} />
          <MobileButton title="Review Before Sending" disabled={busy} onPress={() => void submitForApproval()} />
        </View>
      </MobileCard>

      <MobileCard title="Saved Message Templates">
        <View style={styles.gap}>
          {templates.length === 0 ? (
            <Text style={styles.muted}>No saved templates yet.</Text>
          ) : (
            templates.map((tpl) => (
              <MobileButton
                key={tpl.id}
                title={`Use: ${tpl.name}`}
                variant="secondary"
                onPress={() => {
                  setSubject(tpl.subjectTemplate ?? '');
                  setBody(tpl.bodyTemplate);
                  setNotice(`Loaded "${tpl.name}" template.`);
                }}
              />
            ))
          )}
          <TextInput
            value={templateName}
            onChangeText={setTemplateName}
            placeholder="Save current wording as template..."
            placeholderTextColor={colors.textSubtle}
            style={styles.input}
          />
          <MobileButton title="Save Template" variant="secondary" disabled={busy || !body.trim()} onPress={() => void saveTemplate()} />
        </View>
      </MobileCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bgCanvas },
  content: { padding: 16, gap: 10 },
  title: { color: colors.textPrimary, fontSize: 24, fontWeight: '800' },
  subtitle: { color: colors.textMuted, fontSize: 13, marginBottom: 4 },
  label: { color: colors.textSecondary, fontSize: 12, fontWeight: '600', marginTop: 8, marginBottom: 6 },
  toneRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  gap: { gap: 10, marginTop: 6 },
  rationale: { color: colors.textSecondary, fontSize: 13, lineHeight: 19, marginTop: 8 },
  muted: { color: colors.textMuted, fontSize: 12 },
  input: {
    backgroundColor: colors.bgSurface,
    borderColor: colors.borderDefault,
    borderWidth: 1,
    borderRadius: radii.md,
    color: colors.textPrimary,
    padding: 12,
    fontSize: 14,
  },
});
