import {
  Background,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  BookOpen,
  CheckCircle2,
  Gamepad2,
  GitBranch,
  Languages,
  Lock,
  RefreshCw,
  Unlock,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useThemeMode } from '../context/ThemeModeContext';
import { curriculumApi } from '../services/curriculumApi';
import type { SkillTreeNodeData, SkillTreeResponse } from '../types/eduflow';

type SkillFlowNode = Node<
  {
    course: SkillTreeNodeData;
    isGameMode: boolean;
    selected: boolean;
  },
  'skillNode'
>;

function SkillTreeCourseNode({ data }: NodeProps<SkillFlowNode>) {
  const { course, isGameMode, selected } = data;
  const isCompleted = course.state === 'COMPLETED';
  const isUnlocked = course.state === 'UNLOCKED';

  const containerStyle = isGameMode
    ? isCompleted
      ? 'border-emerald-400 bg-gradient-to-br from-emerald-950/90 to-slate-900 text-white shadow-lg shadow-emerald-500/20'
      : isUnlocked
        ? 'border-indigo-400 bg-gradient-to-br from-indigo-950/90 to-slate-900 text-white shadow-lg shadow-indigo-500/20'
        : 'border-slate-700 bg-slate-900/90 text-slate-300 opacity-85'
    : isCompleted
      ? 'border-emerald-800 bg-emerald-50 text-slate-950'
      : isUnlocked
        ? 'border-slate-900 bg-white text-slate-950'
        : 'border-dashed border-slate-600 bg-slate-100 text-slate-700';

  return (
    <div
      className={`w-64 rounded-2xl border-2 p-3.5 transition ${containerStyle} ${
        selected ? 'ring-4 ring-indigo-400/60' : ''
      }`}
    >
      <Handle type="target" position={Position.Left} className="!h-3 !w-3 !bg-indigo-400" />
      <Handle type="source" position={Position.Right} className="!h-3 !w-3 !bg-emerald-400" />

      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="font-mono text-xs font-extrabold">{course.code}</span>
        <div className="flex items-center gap-1.5">
          <span
            className={
              isGameMode
                ? 'inline-flex items-center gap-0.5 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold uppercase text-cyan-300'
                : 'inline-flex items-center gap-0.5 rounded border border-slate-900 bg-white px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-900'
            }
          >
            <Languages className="h-2.5 w-2.5" />
            {course.language}
          </span>
          {isCompleted ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          ) : isUnlocked ? (
            <Unlock className="h-4 w-4 text-indigo-400" />
          ) : (
            <Lock className="h-4 w-4 text-amber-400" />
          )}
        </div>
      </div>

      <div className="text-xs font-extrabold leading-snug line-clamp-2">{course.title}</div>

      <div className="mt-2 flex items-center justify-between text-[10px] font-semibold opacity-80">
        <span>{course.semesterTitle}</span>
        <span>{course.progressPercentage}%</span>
      </div>

      <div className={isGameMode ? 'mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800' : 'mt-1.5 h-1.5 w-full overflow-hidden rounded bg-slate-300'}>
        <div
          style={{ width: `${course.progressPercentage}%` }}
          className={
            isCompleted
              ? 'h-full bg-emerald-400'
              : isGameMode
                ? 'h-full bg-indigo-400'
                : 'h-full bg-slate-900'
          }
        />
      </div>
    </div>
  );
}

const nodeTypes = { skillNode: SkillTreeCourseNode };

export function SkillTreePage() {
  const { t } = useTranslation();
  const { isGameMode } = useThemeMode();

  const [tree, setTree] = useState<SkillTreeResponse | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadTree = useCallback(async () => {
    setLoading(true);
    try {
      const data = await curriculumApi.getSkillTree();
      setTree(data);
      setSelectedKey((prev) => prev ?? data.nodes[0]?.stableKey ?? null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTree();
  }, [loadTree]);

  const { flowNodes, flowEdges } = useMemo(() => {
    if (!tree) return { flowNodes: [] as SkillFlowNode[], flowEdges: [] as Edge[] };

    // Group nodes by semesterOrder (plus topological tiering for chained prerequisites within same semester)
    const incomingMap = new Map<string, string[]>();
    tree.edges.forEach((e) => {
      const list = incomingMap.get(e.targetStableKey) ?? [];
      list.push(e.sourceStableKey);
      incomingMap.set(e.targetStableKey, list);
    });

    const nodeByKey = new Map(tree.nodes.map((n) => [n.stableKey, n]));
    const depthCache = new Map<string, number>();

    const computeColumn = (key: string, visiting = new Set<string>()): number => {
      if (depthCache.has(key)) return depthCache.get(key)!;
      if (visiting.has(key)) return 0;
      visiting.add(key);
      const parents = incomingMap.get(key) ?? [];
      let col = 0;
      if (parents.length > 0) {
        col = Math.max(...parents.map((p) => computeColumn(p, visiting) + 1));
      } else {
        const node = nodeByKey.get(key);
        col = node ? Math.max(0, node.semesterOrder - 1) : 0;
      }
      depthCache.set(key, col);
      return col;
    };

    const rowCounts = new Map<number, number>();
    const flowNodes: SkillFlowNode[] = tree.nodes.map((course) => {
      const col = computeColumn(course.stableKey);
      const row = rowCounts.get(col) ?? 0;
      rowCounts.set(col, row + 1);
      return {
        id: course.stableKey,
        type: 'skillNode',
        position: { x: col * 340 + 40, y: row * 175 + 40 },
        data: {
          course,
          isGameMode,
          selected: selectedKey === course.stableKey,
        },
      };
    });

    const flowEdges: Edge[] = tree.edges.map((edge) => ({
      id: edge.id,
      source: edge.sourceStableKey,
      target: edge.targetStableKey,
      animated: isGameMode && edge.satisfied,
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: edge.satisfied ? '#34d399' : isGameMode ? '#64748b' : '#334155',
      },
      style: {
        stroke: edge.satisfied ? '#34d399' : isGameMode ? '#64748b' : '#334155',
        strokeWidth: edge.satisfied ? 2.5 : 2,
        strokeDasharray: edge.satisfied ? undefined : '6 4',
      },
    }));

    return { flowNodes, flowEdges };
  }, [tree, isGameMode, selectedKey]);

  const selectedCourse = tree?.nodes.find((n) => n.stableKey === selectedKey) ?? null;

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <GitBranch className={isGameMode ? 'h-5 w-5 text-emerald-400' : 'h-5 w-5 text-slate-900'} />
            <h1 className="text-2xl font-black tracking-tight">{t('skillTree.title')}</h1>
          </div>
          <p className={isGameMode ? 'mt-1 text-sm text-slate-400' : 'mt-1 text-sm text-slate-700'}>
            {t('skillTree.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {tree && (
            <span
              className={
                isGameMode
                  ? 'rounded-xl border border-indigo-500/40 bg-indigo-500/15 px-3 py-1.5 text-xs font-bold text-indigo-200'
                  : 'rounded-lg border-2 border-slate-900 bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-900'
              }
            >
              {tree.curriculum.title} · {t('skillTree.versionLabel', { version: tree.curriculum.versionNumber })}
            </span>
          )}
          <button
            type="button"
            onClick={() => void loadTree()}
            className={
              isGameMode
                ? 'inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200 hover:border-indigo-400'
                : 'inline-flex items-center gap-1.5 rounded-lg border-2 border-slate-900 bg-white px-3 py-1.5 text-xs font-bold text-slate-900 hover:bg-slate-100'
            }
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{t('skillTree.refreshTree')}</span>
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-xs font-bold">
        <span className="inline-flex items-center gap-1.5">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          {t('skillTree.legendCompleted')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Unlock className="h-4 w-4 text-indigo-400" />
          {t('skillTree.legendUnlocked')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Lock className="h-4 w-4 text-amber-400" />
          {t('skillTree.legendLocked')}
        </span>
      </div>

      {/* Main Split: React Flow Canvas + Node Prerequisite Inspector */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div
          className={
            isGameMode
              ? 'h-[560px] overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 lg:col-span-8'
              : 'h-[560px] overflow-hidden rounded-xl border-2 border-slate-900 bg-slate-50 lg:col-span-8'
          }
        >
          <ReactFlow
            nodes={flowNodes}
            edges={flowEdges}
            nodeTypes={nodeTypes}
            fitView
            onNodeClick={(_, node) => setSelectedKey(node.id)}
            proOptions={{ hideAttribution: true }}
          >
            <Background color={isGameMode ? '#1e293b' : '#cbd5e1'} gap={20} />
            <Controls />
            <MiniMap
              nodeColor={(n) => {
                const state = (n.data as SkillFlowNode['data']).course.state;
                return state === 'COMPLETED' ? '#10b981' : state === 'UNLOCKED' ? '#6366f1' : '#64748b';
              }}
              maskColor={isGameMode ? 'rgba(2, 6, 23, 0.7)' : 'rgba(248, 250, 252, 0.7)'}
            />
          </ReactFlow>
        </div>

        {/* Node Inspector Panel */}
        <aside className={isGameMode ? 'game-card p-6 lg:col-span-4' : 'academic-card p-6 lg:col-span-4'}>
          <h2 className="mb-4 text-base font-extrabold">{t('skillTree.inspectorTitle')}</h2>

          {!selectedCourse ? (
            <p className={isGameMode ? 'text-xs text-slate-400' : 'text-xs text-slate-700'}>
              {t('skillTree.selectNodeHint')}
            </p>
          ) : (
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-extrabold text-indigo-400">
                    {selectedCourse.code}
                  </span>
                  <span className="rounded bg-cyan-500/20 px-2 py-0.5 text-[11px] font-bold uppercase text-cyan-300">
                    {t('dashboard.courseLanguage', { lang: selectedCourse.language.toUpperCase() })}
                  </span>
                </div>
                <h3 className="mt-1 text-lg font-black leading-snug">{selectedCourse.title}</h3>
                <div className="mt-2 flex items-center gap-2 text-xs font-semibold">
                  {selectedCourse.gamificationConfig.enabled ? (
                    <span className="inline-flex items-center gap-1 text-indigo-300">
                      <Gamepad2 className="h-3.5 w-3.5" /> {t('dashboard.gameEnabled')}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 opacity-80">
                      <BookOpen className="h-3.5 w-3.5" /> {t('dashboard.simpleAcademic')}
                    </span>
                  )}
                </div>
              </div>

              {/* Expression */}
              <div
                className={
                  isGameMode
                    ? 'rounded-xl border border-slate-800 bg-slate-950/70 p-3.5'
                    : 'rounded-lg border-2 border-slate-900 bg-slate-50 p-3.5'
                }
              >
                <div className="text-[11px] font-bold uppercase opacity-70">
                  {t('skillTree.expressionLabel')}
                </div>
                <div className="mt-1 font-mono text-xs font-extrabold">
                  {selectedCourse.prerequisiteStatus.expression || t('skillTree.noPrerequisites')}
                </div>
              </div>

              {/* Live Clause Breakdown */}
              {selectedCourse.prerequisiteStatus.clauses.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-extrabold">{t('skillTree.clausesTitle')}</div>
                  <ul className="space-y-2">
                    {selectedCourse.prerequisiteStatus.clauses.map((clause, idx) => (
                      <li
                        key={`${clause.label}-${idx}`}
                        className={
                          isGameMode
                            ? 'flex items-start gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-2.5 text-xs'
                            : 'flex items-start gap-2 rounded-lg border border-slate-900 bg-white p-2.5 text-xs'
                        }
                      >
                        {clause.satisfied ? (
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                        ) : (
                          <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                        )}
                        <div>
                          <div className="font-bold">{clause.label}</div>
                          <div className="text-[11px] opacity-75">{clause.detail}</div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <Link
                to={`/courses/${selectedCourse.courseId}`}
                className={
                  isGameMode
                    ? 'block w-full rounded-xl bg-indigo-500 px-4 py-2.5 text-center text-xs font-extrabold text-white shadow-lg shadow-indigo-500/25 hover:bg-indigo-400'
                    : 'block w-full rounded-lg border-2 border-slate-900 bg-slate-900 px-4 py-2.5 text-center text-xs font-extrabold text-white hover:bg-slate-800'
                }
              >
                {t('skillTree.openCourse')}
              </Link>
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}
