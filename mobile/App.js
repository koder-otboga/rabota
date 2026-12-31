import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import { StatusBar } from 'expo-status-bar';

const Calendar = require('./src/calendar');
const storage = require('./src/storage');

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

export default function App() {
  const [currentMonth, setCurrentMonth] = useState(() => Calendar.startOfMonth(new Date()));
  const [data, setData] = useState(() => Calendar.emptyData());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedKey, setSelectedKey] = useState(null);
  const [draftNote, setDraftNote] = useState('');
  const [draftColor, setDraftColor] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    storage.load()
      .then((loaded) => {
        if (active) {
          setData(loaded);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setError('Не удалось загрузить заметки');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const weeks = useMemo(() => {
    const cells = Calendar.buildMonthGrid(currentMonth);
    const result = [];
    for (let index = 0; index < cells.length; index += 7) {
      result.push(cells.slice(index, index + 7));
    }
    return result;
  }, [currentMonth]);

  const summary = useMemo(() => {
    const prefix = Calendar.toKey(currentMonth).slice(0, 7);
    let notes = 0;
    let colored = 0;
    for (const [key, day] of Object.entries(data.days)) {
      if (!key.startsWith(prefix)) {
        continue;
      }
      if (day.note.trim()) {
        notes += 1;
      }
      if (day.color) {
        colored += 1;
      }
    }
    const parts = [
      notes ? `Заметок: ${notes}` : 'Заметок пока нет',
      `Сумма: ${Calendar.formatNumber(Calendar.sumMonthNumbers(data, prefix))}`
    ];
    if (colored) {
      parts.push(`Цветных дней: ${colored}`);
    }
    return parts.join(' · ');
  }, [currentMonth, data]);

  function openDay(key) {
    const day = data.days[key] || { note: '', color: '' };
    setSelectedKey(key);
    setDraftNote(day.note);
    setDraftColor(day.color);
    setError('');
  }

  function closeEditor() {
    setSelectedKey(null);
  }

  async function saveDay() {
    if (!selectedKey || saving) {
      return;
    }
    setSaving(true);
    setError('');
    const next = Calendar.withDay(data, selectedKey, { note: draftNote, color: draftColor });
    try {
      await storage.save(next);
      setData(next);
      setSelectedKey(null);
    } catch {
      setError('Не удалось сохранить заметку');
    } finally {
      setSaving(false);
    }
  }

  function renderDay(cell) {
    const day = data.days[cell.key] || { note: '', color: '' };
    const backgroundColor = day.color ? Calendar.colorWithAlpha(day.color, 0.18) : '#FFFFFF';
    const borderColor = day.color ? Calendar.colorWithAlpha(day.color, 0.6) : '#E2E8F0';
    return (
      <Pressable
        key={cell.key}
        accessibilityRole="button"
        accessibilityLabel={`День ${Calendar.formatFullDate(cell.key)}`}
        onPress={() => openDay(cell.key)}
        style={[
          styles.dayCell,
          { backgroundColor, borderColor },
          !cell.inCurrentMonth && styles.outsideCell,
          cell.isToday && styles.todayCell
        ]}
      >
        <View style={styles.dayTop}>
          <Text style={[styles.dayNumber, cell.isToday && styles.todayNumber]}>{cell.day}</Text>
          {day.color ? <View style={[styles.colorDot, { backgroundColor: day.color }]} /> : null}
        </View>
        {day.note ? <Text numberOfLines={2} style={styles.notePreview}>{day.note}</Text> : null}
      </Pressable>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title}>Календарь заметок</Text>
          <Text style={styles.subtitle}>Нажмите на день, чтобы написать заметку и выбрать цвет</Text>
        </View>

        <View style={styles.calendarCard}>
          <View style={styles.toolbar}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Предыдущий месяц"
              onPress={() => setCurrentMonth((month) => Calendar.addMonths(month, -1))}
              style={styles.navButton}
            >
              <Text style={styles.navText}>‹</Text>
            </Pressable>
            <Text style={styles.monthTitle}>{Calendar.formatMonth(currentMonth)}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Следующий месяц"
              onPress={() => setCurrentMonth((month) => Calendar.addMonths(month, 1))}
              style={styles.navButton}
            >
              <Text style={styles.navText}>›</Text>
            </Pressable>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={() => setCurrentMonth(Calendar.startOfMonth(new Date()))}
            style={styles.todayButton}
          >
            <Text style={styles.todayButtonText}>Сегодня</Text>
          </Pressable>

          <View style={styles.weekdays}>
            {WEEKDAYS.map((day) => <Text key={day} style={styles.weekday}>{day}</Text>)}
          </View>

          {loading ? (
            <View style={styles.loading}>
              <ActivityIndicator size="large" color="#6366F1" />
            </View>
          ) : (
            <View>
              {weeks.map((week, index) => (
                <View key={index} style={styles.weekRow}>
                  {week.map(renderDay)}
                </View>
              ))}
            </View>
          )}
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Text style={styles.summary}>{summary}</Text>
        <Text style={styles.footer}>Данные хранятся только на этом устройстве</Text>
      </ScrollView>

      <Modal visible={selectedKey !== null} transparent animationType="slide" onRequestClose={closeEditor}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {selectedKey ? Calendar.formatFullDate(selectedKey) : ''}
            </Text>
            <TextInput
              autoFocus
              multiline
              maxLength={Calendar.MAX_NOTE_LENGTH}
              value={draftNote}
              onChangeText={setDraftNote}
              placeholder="Заметка…"
              placeholderTextColor="#94A3B8"
              textAlignVertical="top"
              style={styles.noteInput}
            />
            <Text style={styles.colorLabel}>Цвет дня</Text>
            <View style={styles.palette}>
              {Calendar.PRESET_COLORS.map((color) => (
                <Pressable
                  key={color.name}
                  accessibilityRole="button"
                  accessibilityLabel={color.name}
                  onPress={() => setDraftColor(color.value)}
                  style={[
                    styles.colorOption,
                    color.value ? { backgroundColor: color.value } : styles.noColor,
                    draftColor === color.value && styles.selectedColor
                  ]}
                >
                  {color.value ? null : <Text style={styles.noColorText}>×</Text>}
                </Pressable>
              ))}
            </View>
            <View style={styles.modalActions}>
              <Pressable accessibilityRole="button" onPress={closeEditor} style={styles.cancelButton}>
                <Text style={styles.cancelButtonText}>Отмена</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={saving}
                onPress={saveDay}
                style={[styles.saveButton, saving && styles.disabledButton]}
              >
                <Text style={styles.saveButtonText}>{saving ? 'Сохранение…' : 'Сохранить'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F5F7FB'
  },
  content: {
    padding: 16,
    paddingBottom: 28
  },
  header: {
    marginBottom: 16
  },
  title: {
    color: '#0F172A',
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.4
  },
  subtitle: {
    marginTop: 5,
    color: '#64748B',
    fontSize: 13,
    lineHeight: 18
  },
  calendarCard: {
    padding: 10,
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderWidth: 1,
    borderRadius: 18
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  navButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EEF2FF',
    borderRadius: 12
  },
  navText: {
    color: '#4F46E5',
    fontSize: 28,
    lineHeight: 30
  },
  monthTitle: {
    flex: 1,
    color: '#0F172A',
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center'
  },
  todayButton: {
    alignSelf: 'center',
    marginVertical: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#EEF2FF',
    borderRadius: 10
  },
  todayButtonText: {
    color: '#4F46E5',
    fontWeight: '600'
  },
  weekdays: {
    flexDirection: 'row',
    marginBottom: 6
  },
  weekday: {
    flex: 1,
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center'
  },
  weekRow: {
    flexDirection: 'row'
  },
  dayCell: {
    flex: 1,
    height: 64,
    margin: 2,
    padding: 4,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderRadius: 10
  },
  outsideCell: {
    opacity: 0.45
  },
  todayCell: {
    borderColor: '#6366F1',
    borderWidth: 2
  },
  dayTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  dayNumber: {
    minWidth: 20,
    color: '#475569',
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center'
  },
  todayNumber: {
    overflow: 'hidden',
    color: '#FFFFFF',
    backgroundColor: '#6366F1',
    borderRadius: 6
  },
  colorDot: {
    width: 8,
    height: 8,
    borderRadius: 4
  },
  notePreview: {
    marginTop: 2,
    color: '#64748B',
    fontSize: 9,
    lineHeight: 11
  },
  loading: {
    minHeight: 300,
    alignItems: 'center',
    justifyContent: 'center'
  },
  error: {
    marginTop: 12,
    color: '#DC2626',
    fontSize: 13,
    textAlign: 'center'
  },
  summary: {
    marginTop: 14,
    color: '#64748B',
    fontSize: 12,
    textAlign: 'center'
  },
  footer: {
    marginTop: 5,
    color: '#94A3B8',
    fontSize: 11,
    textAlign: 'center'
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(15, 23, 42, 0.45)'
  },
  modalCard: {
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
    padding: 20,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24
  },
  modalTitle: {
    marginBottom: 14,
    color: '#0F172A',
    fontSize: 18,
    fontWeight: '700',
    textTransform: 'capitalize'
  },
  noteInput: {
    minHeight: 120,
    padding: 12,
    color: '#334155',
    fontSize: 16,
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
    borderWidth: 1,
    borderRadius: 12
  },
  colorLabel: {
    marginTop: 16,
    marginBottom: 10,
    color: '#475569',
    fontSize: 14,
    fontWeight: '600'
  },
  palette: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10
  },
  colorOption: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderRadius: 16
  },
  noColor: {
    backgroundColor: '#FFFFFF',
    borderColor: '#CBD5E1'
  },
  noColorText: {
    color: '#EF4444',
    fontSize: 20,
    lineHeight: 22
  },
  selectedColor: {
    borderColor: '#6366F1'
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 20
  },
  cancelButton: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    backgroundColor: '#EEF2FF',
    borderRadius: 12
  },
  cancelButtonText: {
    color: '#4F46E5',
    fontWeight: '600'
  },
  saveButton: {
    paddingHorizontal: 18,
    paddingVertical: 11,
    backgroundColor: '#6366F1',
    borderRadius: 12
  },
  disabledButton: {
    opacity: 0.6
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontWeight: '600'
  }
});
