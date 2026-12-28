import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  ClipboardCopy,
  ClipboardPaste,
  Download,
  Eye,
  Monitor,
  Moon,
  RotateCcw,
  Save,
  Sun,
  Trash2,
  Upload,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ALL_FLASHCARDS, ALL_SCENARIOS } from '../data/registry';
import type { ThemeMode } from '../types/learning';
import { compressAvatarImage } from '../utils/avatar';
import { copyTextReliable, triggerJsonDownload } from '../utils/clipboard';
import { soundEngine } from '../utils/sound';
import { getTodayDateStr } from '../utils/storage';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

const THEME_OPTIONS: { id: ThemeMode; label: string; icon: React.ReactNode }[] = [
  { id: 'light', label: '浅色', icon: <Sun className="h-3.5 w-3.5" /> },
  { id: 'dark', label: '深色', icon: <Moon className="h-3.5 w-3.5" /> },
  { id: 'system', label: '跟随系统', icon: <Monitor className="h-3.5 w-3.5" /> },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({ open, onClose }) => {
  const {
    state,
    resolvedTheme,
    setThemeMode,
    toggleSoundMuted,
    toggleFurigana,
    updateProfile,
    exportBackupJson,
    importBackupJson,
    resetAllData,
    showToast,
  } = useApp();

  const [nicknameDraft, setNicknameDraft] = useState(state.profile.nickname);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarSizeHint, setAvatarSizeHint] = useState<string | null>(null);
  const [copiedBackup, setCopiedBackup] = useState(false);
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [confirmResetStep, setConfirmResetStep] = useState(false);

  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const backupFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setNicknameDraft(state.profile.nickname);
      setImportError(null);
      setConfirmResetStep(false);
    }
  }, [open, state.profile.nickname]);

  if (!open) return null;

  const totalXp =
    (state.xpByModule['jp-teaching'] ?? 0) +
    (state.xpByModule['en-trade'] ?? 0) +
    (state.xpByModule['en-freight'] ?? 0);
  const masteredCards = ALL_FLASHCARDS.filter(
    (c) => state.flashcardMastery[c.id] === 'mastered'
  ).length;
  const solvedCount = ALL_SCENARIOS.filter(
    (sc) => state.solvedScenarios[sc.id] === sc.correctOptionId
  ).length;

  const handleSaveNickname = () => {
    soundEngine.playClick();
    const cleaned = nicknameDraft.trim().slice(0, 20) || '双赛道学习者';
    setNicknameDraft(cleaned);
    updateProfile({ nickname: cleaned });
    showToast('昵称已保存', 'success');
  };

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingAvatar(true);
    try {
      const { dataUrl, sizeKB } = await compressAvatarImage(file);
      updateProfile({ avatarDataUrl: dataUrl });
      setAvatarSizeHint(`已自动裁切压缩至 200×200（约 ${sizeKB} KB）`);
      soundEngine.playCorrect();
      showToast(`头像已更新（已压缩至 ${sizeKB} KB）`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '头像处理失败，请重试';
      soundEngine.playWrong();
      showToast(msg, 'neutral');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = () => {
    soundEngine.playClick();
    updateProfile({ avatarDataUrl: null });
    setAvatarSizeHint(null);
    showToast('已恢复默认头像', 'neutral');
  };

  const handleDownloadBackup = () => {
    soundEngine.playClick();
    const json = exportBackupJson();
    const filename = `日英双赛道学习备份_${getTodayDateStr()}.json`;
    const ok = triggerJsonDownload(filename, json);
    if (ok) {
      showToast('已触发 .json 备份文件下载（手机端若未弹出请用下方复制文本）', 'success');
    } else {
      showToast('当前环境不支持直接下载，请点击「一键复制备份文本」', 'neutral');
    }
  };

  const handleCopyBackupText = async () => {
    const json = exportBackupJson();
    const ok = await copyTextReliable(json);
    if (ok) {
      soundEngine.playCorrect();
      setCopiedBackup(true);
      showToast('完整备份 JSON 文本已复制到剪贴板，可粘贴到备忘录保存！', 'success');
      window.setTimeout(() => setCopiedBackup(false), 2000);
    } else {
      soundEngine.playWrong();
      showToast('剪贴板受限，请改用「导出 .json 文件」', 'neutral');
    }
  };

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImportError(null);
    const reader = new FileReader();
    reader.onerror = () => setImportError('读取备份文件失败，请重试');
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const res = importBackupJson(text);
      if (!res.ok) {
        soundEngine.playWrong();
        setImportError(res.error ?? '导入失败');
      } else {
        setShowPasteBox(false);
        setPasteText('');
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleRestoreFromText = () => {
    setImportError(null);
    const res = importBackupJson(pasteText);
    if (!res.ok) {
      soundEngine.playWrong();
      setImportError(res.error ?? '导入失败');
    } else {
      setPasteText('');
      setShowPasteBox(false);
    }
  };

  const handleTestSound = () => {
    if (state.soundMuted) {
      toggleSoundMuted();
      window.setTimeout(() => soundEngine.playCorrect(), 40);
    } else {
      soundEngine.playCorrect();
    }
    showToast('音效测试正常 ♪', 'neutral');
  };

  const handleConfirmReset = () => {
    resetAllData();
    setConfirmResetStep(false);
    setAvatarSizeHint(null);
    setPasteText('');
    setShowPasteBox(false);
    onClose();
  };

  const avatarInitial = (state.profile.nickname.trim()[0] || '学').toUpperCase();

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-[2px] md:items-center md:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl bg-[#F6F7F9] shadow-2xl animate-fade-up md:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200/80 bg-white px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">个人与设置中心</h2>
            <p className="text-xs text-slate-500">
              头像昵称 · 浅深色主题 · 音效偏好 · 进度备份与恢复
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500 hover:bg-slate-200 cursor-pointer"
            aria-label="关闭设置中心"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 pb-safe">
          {/* 1. Profile & Avatar */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <div className="mb-3 flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <User className="h-4 w-4 text-slate-500" />
              <span>个人信息与头像</span>
            </div>

            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              {/* Avatar Upload Button */}
              <div className="flex items-center gap-3.5">
                <div className="relative shrink-0">
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => avatarInputRef.current?.click()}
                    className="group relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border-2 border-slate-200 bg-gradient-to-br from-indigo-500 to-sky-500 text-xl font-bold text-white shadow-xs transition hover:opacity-95 cursor-pointer"
                    title="点击从相册或本地文件更换头像"
                  >
                    {state.profile.avatarDataUrl ? (
                      <img
                        src={state.profile.avatarDataUrl}
                        alt={state.profile.nickname}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span>{avatarInitial}</span>
                    )}
                    <span className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition group-hover:opacity-100">
                      <Camera className="h-5 w-5 text-white" />
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    className="absolute -right-0.5 -bottom-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-slate-900 text-white shadow-xs cursor-pointer"
                    aria-label="上传头像"
                  >
                    <Camera className="h-3 w-3" />
                  </button>
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarFileChange}
                    className="hidden"
                  />
                </div>

                <div className="space-y-1 sm:hidden">
                  <p className="text-sm font-bold text-slate-900">{state.profile.nickname}</p>
                  <p className="text-[11px] text-slate-500">
                    点击头像换图，自动裁切压缩为 200×200
                  </p>
                </div>
              </div>

              {/* Nickname Input & Avatar Actions */}
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={nicknameDraft}
                    maxLength={20}
                    onChange={(e) => setNicknameDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveNickname();
                    }}
                    placeholder="输入你的学习昵称（最多20字）"
                    className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 outline-none transition focus:border-indigo-400"
                  />
                  <button
                    type="button"
                    onClick={handleSaveNickname}
                    className="flex shrink-0 items-center gap-1 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white transition hover:opacity-90 cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5" />
                    保存
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => avatarInputRef.current?.click()}
                    className="font-semibold text-indigo-600 underline hover:opacity-80 cursor-pointer"
                  >
                    {uploadingAvatar ? '压缩处理中...' : '选择图片上传'}
                  </button>
                  {state.profile.avatarDataUrl && (
                    <>
                      <span>·</span>
                      <button
                        type="button"
                        onClick={handleRemoveAvatar}
                        className="font-medium text-slate-500 hover:text-rose-600 cursor-pointer"
                      >
                        移除头像
                      </button>
                    </>
                  )}
                  <span className="text-slate-400">
                    {avatarSizeHint ?? 'Canvas 200×200 轻量化存储，不占手机缓存'}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* 2. Appearance, Sound & Preferences */}
          <section className="space-y-3.5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            {/* Theme Switcher */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">外观主题</span>
                <span className="text-[11px] text-slate-400">
                  当前生效：{resolvedTheme === 'dark' ? '深色模式' : '浅色模式'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1">
                {THEME_OPTIONS.map((opt) => {
                  const active = state.themeMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setThemeMode(opt.id)}
                      className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
                        active
                          ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200/80 dark:ring-slate-600'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      {opt.icon}
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sound Toggle Row */}
            <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                  {state.soundMuted ? (
                    <VolumeX className="h-4 w-4 text-slate-400" />
                  ) : (
                    <Volume2 className="h-4 w-4 text-emerald-600" />
                  )}
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900">翻卡与答题提示音效</p>
                  <p className="text-[11px] text-slate-500">
                    离线 Web Audio 合成音，点击即响
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleTestSound}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  试听
                </button>
                <button
                  type="button"
                  role="switch"
                  aria-checked={!state.soundMuted}
                  onClick={toggleSoundMuted}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                    !state.soundMuted ? 'bg-emerald-500' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-xs transition-transform ${
                      !state.soundMuted ? 'translate-x-5.5' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Japanese Furigana Toggle Row */}
            <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                  <Eye className="h-4 w-4 text-rose-500" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900">日语假名标注（ふりがな）</p>
                  <p className="text-[11px] text-slate-500">
                    高中日语教资模块默认显示汉字上方假名
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={state.showFurigana}
                onClick={toggleFurigana}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                  state.showFurigana ? 'bg-emerald-500' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-xs transition-transform ${
                    state.showFurigana ? 'translate-x-5.5' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </section>

          {/* 3. Progress Backup & Restore (File + Android WebView Copy/Paste Fallback) */}
          <section className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold text-slate-800">学习进度备份与导入恢复</h3>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  完整包含三赛道进度、错题收藏、打卡日历、XP 等级、头像与主题设置
                </p>
              </div>
            </div>

            {/* Compact Live Backup Summary */}
            <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-slate-50 p-2.5 text-center">
              <div>
                <p className="text-[10px] text-slate-400">累计 XP</p>
                <p className="text-xs font-extrabold text-slate-900">{totalXp}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400">已掌握闪卡</p>
                <p className="text-xs font-extrabold text-slate-900">{masteredCards}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400">通关案例</p>
                <p className="text-xs font-extrabold text-slate-900">{solvedCount}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400">打卡天数</p>
                <p className="text-xs font-extrabold text-slate-900">
                  {state.checkInDates.length}
                </p>
              </div>
            </div>

            {/* Method 1: File Download / Upload */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-slate-800 transition hover:bg-slate-100 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-indigo-600" />
                导出 .json 文件
              </button>
              <button
                type="button"
                onClick={() => backupFileInputRef.current?.click()}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-slate-800 transition hover:bg-slate-100 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5 text-emerald-600" />
                导入 .json 文件
              </button>
              <input
                ref={backupFileInputRef}
                type="file"
                accept="application/json,.json,text/plain"
                onChange={handleImportFileChange}
                className="hidden"
              />
            </div>

            {/* Method 2: Android Capacitor WebView Text Copy / Paste Fallback */}
            <div className="rounded-xl border border-indigo-200/80 bg-indigo-50 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-indigo-700">
                  Android 手机端兜底：文本复制 / 粘贴恢复
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleCopyBackupText}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-bold text-slate-800 shadow-2xs transition hover:bg-slate-50 cursor-pointer"
                >
                  {copiedBackup ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      已复制备份文本
                    </>
                  ) : (
                    <>
                      <ClipboardCopy className="h-3.5 w-3.5 text-indigo-600" />
                      一键复制备份文本
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setImportError(null);
                    setShowPasteBox((v) => !v);
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-bold text-slate-800 shadow-2xs transition hover:bg-slate-50 cursor-pointer"
                >
                  <ClipboardPaste className="h-3.5 w-3.5 text-emerald-600" />
                  {showPasteBox ? '收起粘贴框' : '粘贴文本恢复'}
                </button>
              </div>

              {showPasteBox && (
                <div className="space-y-2 pt-1 animate-fade-up">
                  <textarea
                    value={pasteText}
                    onChange={(e) => {
                      setPasteText(e.target.value);
                      setImportError(null);
                    }}
                    rows={4}
                    placeholder='在此粘贴之前复制的 JSON 备份文本（以 {"app":"dual-track-learning-app"... 开头）'
                    className="w-full rounded-xl border border-slate-200 bg-white p-2.5 font-mono text-[11px] text-slate-800 outline-none focus:border-indigo-400"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPasteText('');
                        setShowPasteBox(false);
                        setImportError(null);
                      }}
                      className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      onClick={handleRestoreFromText}
                      className="flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      确认导入并覆盖当前进度
                    </button>
                  </div>
                </div>
              )}
            </div>

            {importError && (
              <div className="flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{importError}</span>
              </div>
            )}
          </section>

          {/* 4. Danger Zone: Reset All Data with Double Confirmation */}
          <section className="rounded-2xl border border-rose-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-xs font-bold text-rose-700">清空全部本地数据</h3>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  重置全部模块进度、XP、打卡、收藏及头像昵称（操作不可撤销）
                </p>
              </div>
              {!confirmResetStep && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setConfirmResetStep(true);
                  }}
                  className="flex shrink-0 items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 transition hover:opacity-90 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  清空数据
                </button>
              )}
            </div>

            {confirmResetStep && (
              <div className="mt-3 space-y-2.5 rounded-xl border border-rose-300 bg-rose-50 p-3 animate-fade-up">
                <div className="flex items-start gap-2 text-xs font-semibold text-rose-800">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    二次确认：真的要清空所有 3 个模块的学习记录、等级、打卡与头像吗？建议先点上方导出或复制备份！
                  </span>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setConfirmResetStep(false);
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    我再想想
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmReset}
                    className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer"
                  >
                    确认彻底清空
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
