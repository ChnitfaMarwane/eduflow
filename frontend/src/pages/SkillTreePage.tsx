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
  CheckCircle2,
  Compass,
  GitBranch,
  Languages,
  Lock,
  RefreshCw,
  ScrollText,
  Shield,
  Sparkles,
  Unlock,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatedBackdrop } from '../components/ui/AnimatedBackdrop';
import { GameButton } from '../components/ui/GameButton';
import { GameCard } from '../components/ui/GameCard';
import { useThemeMode } from '../context/ThemeModeContext';
import { curriculumApi } from '../services/curriculumApi';
import type { SkillTreeNodeData, SkillTreeResponse } from '../types/eduflow';

type SkillFlowNode = Node<
  {
    course: SkillTreeNodeData;
    isGameSkin: boolean;
    selected: boolean;
  },
  'skillNode'
>;

function SkillTreeCourseNode({ data }: NodeProps<SkillFlowNode>) {
  const { course, isGameSkin, selected } = data;
  const isCompleted = course.state === 'COMPLETED';
  const isUnlocked = course.state === 'UNLOCKED';

  const containerStyle = isGameSkin
    ? isCompleted
      ? 'border-emerald-500 bg-gradient-to-b from-emerald-50 to-white text-slate-900 shadow-[0_6px_0_rgba(16,185,129,0.35)]'
      : isUnlocked
        ? 'border-amber-400 bg-gradient-to-b from-amber-50 to-white text-slate-900 shadow-[0_6px_0_rgba(245,158,11,0.35)] ring-4 ring-amber-300/40'
        : 'border-slate-300 bg-slate-100/95 text-slate-600 shadow-[0_4px_0_rgba(148,163,184,0.35)]'
    : isCompleted
      ? 'border-emerald-600 bg-emerald-50/50 text-slate-900'
      : isUnlocked
        ? 'border-[#0056D2] bg-white text-slate-900'
        : 'border-dashed border-slate-300 bg-slate-50 text-slate-500';

  return (
    <div
      className={`w-64 transition ${isGameSkin ? 'rounded-3xl border-2 p-4' : 'rounded-xl border p-3.5'} ${containerStyle} ${
        selected ? 'ring-4 ring-sky-400/70' : ''
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className={isGameSkin ? '!h-3.5 !w-3.5 !border-2 !border-white !bg-amber-400' : '!h-2.5 !w-2.5 !bg-[#0056D2]'}
      />
      <Handle
        type="source"
        position={Position.Right}
        className={isGameSkin ? '!h-3.5 !w-3.5 !border-2 !border-white !bg-emerald-500' : '!h-2.5 !w-2.5 !bg-emerald-600'}
      />

      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {isGameSkin && (
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-xl text-white ${
                isCompleted
                  ? 'bg-emerald-500'
                  : isUnlocked
                    ? 'bg-amber-500'
                    : 'bg-slate-400'
              }`}
            >
              {isCompleted ? (
                <Shield className="h-3.5 w-3.5" />
              ) : isUnlocked ? (
                <ScrollText className="h-3.5 w-3.5" />
              ) : (
                <Lock className="h-3.5 w-3.5" />
              )}
            </span>
          )}
          <span className="font-mono text-xs font-extrabold">{course.code}</span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-center gap-0.5 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">
            <Languages className="h-2.5 w-2.5" />
            {course.language}
          </span>
          {!isGameSkin &&
            (isCompleted ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            ) : isUnlocked ? (
              <Unlock className="h-4 w-4 text-[#0056D2]" />
            ) : (
              <Lock className="h-4 w-4 text-slate-400" />
            ))}
        </div>
      </div>

      <div className="line-clamp-2 text-xs font-bold leading-snug">{course.title}</div>

      <div className="mt-2 flex items-center justify-between text-[10px] font-semibold text-slate-500">
        <span>{course.semesterTitle}</span>
        <span>{course.progressPercentage}%</span>
      </div>

      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          style={{ width: `${course.progressPercentage}%` }}
          className={
            isCompleted
              ? 'h-full bg-emerald-500'
              : isGameSkin
                ? 'h-full bg-gradient-to-r from-amber-400 to-sky-500'
                : 'h-full bg-[#0056D2]'
          }
        />
      </div>
    </div>
  );
}

const nodeTypes = { skillNode: SkillTreeCourseNode };

export function SkillTreePage() {
  const { t } = useTranslation();
  const { isGameSkin } = useThemeMode();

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

    const ROW_GAP = 180;
    const COL_GAP = 340;
    const colBuckets = new Map<number, SkillTreeNodeData[]>();
    tree.nodes.forEach((course) => {
      const col = computeColumn(course.stableKey);
      const list = colBuckets.get(col) ?? [];
      list.push(course);
      colBuckets.set(col, list);
    });

    const maxRows = Math.max(1, ...Array.from(colBuckets.values()).map((list) => list.length));
    const flowNodes: SkillFlowNode[] = [];
    Array.from(colBuckets.entries())
      .sort(([a], [b]) => a - b)
      .forEach(([col, list]) => {
        const yOffset = ((maxRows - list.length) * ROW_GAP) / 2;
        list.forEach((course, row) => {
          flowNodes.push({
            id: course.stableKey,
            type: 'skillNode',
            position: { x: col * COL_GAP + 40, y: yOffset + row * ROW_GAP + 40 },
            data: {
              course,
              isGameSkin,
              selected: selectedKey === course.stableKey,
            },
          });
        });
      });

    const flowEdges: Edge[] = tree.edges.map((edge) => ({
      id: edge.id,
      source: edge.sourceStableKey,
      target: edge.targetStableKey,
      animated: isGameSkin && edge.satisfied,
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: edge.satisfied
          ? isGameSkin
            ? '#F59E0B'
            : '#0056D2'
          : '#94A3B8',
      },
      style: {
        stroke: edge.satisfied
          ? isGameSkin
            ? '#F59E0B'
            : '#0056D2'
          : '#94A3B8',
        strokeWidth: edge.satisfied ? 3 : 2,
        strokeDasharray: edge.satisfied ? undefined : '6 4',
      },
    }));

    return { flowNodes, flowEdges };
  }, [tree, isGameSkin, selectedKey]);

  const selectedCourse = tree?.nodes.find((n) => n.stableKey === selectedKey) ?? null;

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-7 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            {isGameSkin ? (
              <Compass className="h-6 w-6 text-amber-500" />
            ) : (
              <GitBranch className="h-5 w-5 text-[#0056D2]" />
            )}
            <h1 className="text-2xl font-bold tracking-tight">
              {isGameSkin ? t('skillTree.worldMapTitle') : t('skillTree.title')}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {tree && (
            <span className="rounded-xl border border-sky-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700">
              {tree.curriculum.title} ·{' '}
              {t('skillTree.versionLabel', { version: tree.curriculum.versionNumber })}
            </span>
          )}
          <GameButton type="button" variant="ghost" size="sm" onClick={() => void loadTree()}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{t('skillTree.refreshTree')}</span>
          </GameButton>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-slate-700">
        <span className="inline-flex items-center gap-1.5">
          <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          {t('skillTree.legendCompleted')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className={isGameSkin ? 'h-4 w-4 text-amber-500' : 'h-4 w-4 text-[#0056D2]'} />
          {t('skillTree.legendUnlocked')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Lock className="h-4 w-4 text-slate-400" />
          {t('skillTree.legendLocked')}
        </span>
      </div>

      {/* Interactive World Map Canvas + Inspector */}
      <div className="grid gap-6 lg:grid-cols-3">
        <GameCard
          className={`relative h-[540px] overflow-hidden lg:col-span-2 ${
            isGameSkin ? '!bg-gradient-to-br !from-sky-50 !via-emerald-50/40 !to-amber-50/40' : ''
          }`}
        >
          <AnimatedBackdrop variant="map" accent={isGameSkin ? 'game' : 'classic'} />
          <ReactFlow
            nodes={flowNodes}
            edges={flowEdges}
            nodeTypes={nodeTypes}
            fitView
            onNodeClick={(_, node) => setSelectedKey(node.id)}
          >
            <Background color={isGameSkin ? '#BAE6FD' : '#E2E8F0'} gap={20} />
            <Controls />
            <MiniMap
              nodeColor={(n) => {
                const state = (n.data as { course?: SkillTreeNodeData })?.course?.state;
                if (state === 'COMPLETED') return '#10B981';
                if (state === 'UNLOCKED') return isGameSkin ? '#F59E0B' : '#0056D2';
                return '#94A3B8';
              }}
            />
          </ReactFlow>
        </GameCard>

        {/* Node Inspector */}
        <GameCard variant="parchment" className="p-5 space-y-4">
          <h2 className="text-base font-bold">{t('skillTree.inspectorTitle')}</h2>

          {!selectedCourse ? (
            <p className="text-xs text-slate-500">{t('skillTree.selectNodeHint')}</p>
          ) : (
            <div className="space-y-4">
              <div>
                <span className="font-mono text-xs font-bold text-[#0056D2]">
                  {selectedCourse.code} · {selectedCourse.language.toUpperCase()}
                </span>
                <h3 className="mt-1 text-lg font-bold text-slate-900">{selectedCourse.title}</h3>
                <p className="text-xs text-slate-500">{selectedCourse.semesterTitle}</p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="text-[11px] font-bold uppercase text-slate-500">
                  {t('skillTree.expressionLabel')}
                </div>
                <p className="mt-1 font-mono text-xs font-bold text-slate-800">
                  {selectedCourse.prerequisiteStatus.expression || t('skillTree.noPrerequisites')}
                </p>
              </div>

              {selectedCourse.prerequisiteStatus.clauses.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-700">
                    {t('skillTree.clausesTitle')}
                  </div>
                  {selectedCourse.prerequisiteStatus.clauses.map((clause, i) => (
                    <div
                      key={`${clause.type}-${i}`}
                      className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-2.5 text-xs"
                    >
                      {clause.satisfied ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                      ) : (
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                      )}
                      <div>
                        <div className="font-bold text-slate-900">{clause.label}</div>
                        <div className="text-[11px] text-slate-500">{clause.detail}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <Link to={`/courses/${selectedCourse.courseId}`} className="block">
                <GameButton variant="play" size="md" className="w-full">
                  {t('skillTree.openCourse')}
                </GameButton>
              </Link>
            </div>
          )}
        </GameCard>
      </div>
    </main>
  );
}
