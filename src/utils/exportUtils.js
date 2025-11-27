/**
 * 导出工具函数
 * 统一处理各种格式的模型导出
 */

// 简化的导入方式，避免循环依赖
let stateManager = null;

/**
 * 计算杆件长度
 * @param {Array} member - 杆件对象 [startNode, endNode, name, type]
 * @param {Array} nodes - 节点数组
 * @returns {number} 杆件长度
 */
function calculateMemberLength(member, nodes) {
  // 兼容不同的杆件对象格式
  const startNodeIndex = member.nodes ? member.nodes[0] : member[0];
  const endNodeIndex = member.nodes ? member.nodes[1] : member[1];

  const startNode = startNodeIndex !== undefined ? nodes[startNodeIndex] : null;
  const endNode = endNodeIndex !== undefined ? nodes[endNodeIndex] : null;

  if (!startNode || !endNode) return 0;

  const dx = endNode.x - startNode.x;
  const dy = endNode.y - startNode.y;
  const dz = endNode.z - startNode.z;

  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/**
 * 获取杆件起点坐标
 * @param {Array} member - 杆件对象 [startNode, endNode, name, type]
 * @param {Array} nodes - 节点数组
 * @returns {Object} 起点坐标 {x, y, z}
 */
function getMemberStartPoint(member, nodes) {
  // 兼容不同的杆件对象格式
  const startNodeIndex = member.nodes ? member.nodes[0] : member[0];
  const startNode = startNodeIndex !== undefined ? nodes[startNodeIndex] : null;

  if (startNode) {
    return {
      x: Math.round(startNode.x * 100) / 100,
      y: Math.round(startNode.y * 100) / 100,
      z: Math.round(startNode.z * 100) / 100
    };
  }

  return { x: 0, y: 0, z: 0 };
}

/**
 * 获取状态管理器
 */
async function getState() {
  if (!stateManager) {
    stateManager = await import('../controllers/structureController.js').then(module => module.getState());
  }
  return stateManager;
}

/**
 * 导出JSON格式的杆件清单
 * @param {string} fileName - 文件名（不含扩展名）
 * @param {Object} options - 导出选项
 */
export function exportJSONMemberList(fileName = 'member_list', options = {}) {
  // 异步获取状态
  return getState().then(state => {
    exportJSONMemberListInternal(state, fileName, options);
  });
}

/**
 * 内部导出函数
 * @param {Object} state - 状态对象
 * @param {string} fileName - 文件名
 * @param {Object} options - 导出选项
 */
function exportJSONMemberListInternal(state, fileName, options = {}) {

  if (!state.trussData || !state.trussData.members) {
    alert('没有可导出的杆件数据');
    return;
  }

  const memberList = [];
  const currentTime = new Date().toISOString();

  state.trussData.members.forEach((member, index) => {
    const memberInfo = state.memberParamsStore[index];
    const memberCategory = state.memberCategories[index];

    // 计算杆件长度和起点坐标
    const length = calculateMemberLength(member, state.trussData.nodes);
    const startPoint = getMemberStartPoint(member, state.trussData.nodes);

    // 提取截面参数
    const profile = memberInfo || {};
    const profileParams = member.profile?.params || {};

    const memberData = {
      index: index,
      name: member[2] || `杆件${index}`,
      type: member[3] || memberCategory || 'UNKNOWN',
      category: memberCategory,
      geometry: {
        length: Math.round(length * 100) / 100, // 保留两位小数
        startPoint: {
          x: Math.round(startPoint.x * 100) / 100,
          y: Math.round(startPoint.y * 100) / 100,
          z: Math.round(startPoint.z * 100) / 100
        },
        nodes: member.nodes
      },
      profile: {
        kind: member.profile?.kind || profile.kind || 'UNKNOWN',
        dimensions: {
          depth: profileParams.web_depth || profileParams.depth || profile.H || 0,
          width: profileParams.flange_width || profileParams.width || profile.B || 0,
          thickness: profileParams.thickness || profile.T || 0,
          lip_length: profileParams.lip_width || profileParams.lip_length || profile.L || 0
        }
      },
      material: member.material || profile.material || 'UNKNOWN',
      connection: {
        alignment: member.connectionRule?.alignment || profile.alignment || 'center',
        startAnchor: member.connectionRule?.start_anchor || profile.piercePointKey || 'center',
        endAnchor: member.connectionRule?.end_anchor || profile.piercePointKey || 'center',
        rotation: member.connectionRule?.rotation_deg || profile.rotationDeg || 0,
        rule: member.connectionRule?.rule || profile.connectionRule || 'center_to_center'
      }
    };

    memberList.push(memberData);
  });

  // 创建导出数据
  const exportData = {
    metadata: {
      exportTime: currentTime,
      fileName: fileName,
      totalMembers: memberList.length,
      structureType: state.trussData.type || 'truss',
      exportFormat: 'JSON_MEMBER_LIST',
      version: '1.0'
    },
    summary: {
      memberCounts: {},
      totalLength: 0,
      totalWeight: 0 // 可以根据材料密度计算重量
    },
    members: memberList
  };

  // 计算统计信息
  memberList.forEach(member => {
    const type = member.type;
    exportData.summary.memberCounts[type] = (exportData.summary.memberCounts[type] || 0) + 1;
    exportData.summary.totalLength += member.geometry.length;
  });

  // 转换为JSON并下载
  const dataStr = JSON.stringify(exportData, null, 2);
  const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);
  const exportFileDefaultName = `${fileName}.json`;

  const linkElement = document.createElement('a');
  linkElement.setAttribute('href', dataUri);
  linkElement.setAttribute('download', exportFileDefaultName);
  linkElement.click();

  console.log(`导出JSON杆件清单完成: ${exportFileDefaultName}`);
  console.log(`包含 ${memberList.length} 根杆件，总长度: ${Math.round(exportData.summary.totalLength)} mm`);
}

/**
 * 统一的导出函数
 * @param {string} fileName - 文件名（不含扩展名）
 * @param {string} format - 导出格式 ('json', 'instance', 'ifc', 'svg')
 * @param {boolean} fromGeneratePanel - 是否来自生成任务面板
 */
export function exportModel(fileName, format, fromGeneratePanel = false) {
  console.log(`开始导出模型: fileName=${fileName}, format=${format}, fromGeneratePanel=${fromGeneratePanel}`);

  // 获取实际的文件名
  const actualFileName = fileName || (fromGeneratePanel ?
    document.getElementById('generateExportFileName')?.value :
    document.getElementById('exportFileName')?.value) || 'model_export';

  switch (format) {
    case 'json':
      exportJSONMemberList(actualFileName);
      break;

    case 'instance':
      // 导出实例JSON
      if (fromGeneratePanel) {
        // 从生成任务面板调用，需要先确保数据已生成
        exportInstanceFromGeneratePanel(actualFileName);
      } else {
        // 从编辑任务面板调用
        return getState().then(state => {
          if (!state.trussData || !state.trussData.members) {
            alert('没有可导出的实例数据，请先生成结构模型');
            return;
          }
          exportInstanceJSON(state, actualFileName);
        });
      }
      break;

    case 'ifc':
      // 导出IFC文件
      alert('IFC文件导出功能正在开发中');
      break;

    case 'svg':
      // 导出SVG图纸
      alert('SVG图纸导出功能正在开发中');
      break;

    default:
      alert(`不支持的导出格式: ${format}`);
  }
}

/**
 * 从生成任务面板导出实例
 * @param {string} fileName - 文件名
 */
function exportInstanceFromGeneratePanel(fileName) {
  // 检查是否有生成的结构数据
  return getState().then(state => {
    if (!state.trussData || !state.trussData.members) {
      alert('请先生成结构模型，然后再导出');
      return;
    }
    exportInstanceJSON(state, fileName);
  });
}

/**
 * 导出实例JSON
 * @param {Object} state - 状态对象
 * @param {string} fileName - 文件名
 */
function exportInstanceJSON(state, fileName) {
  const exportData = {
    name: fileName || '未命名结构实例',
    description: '结构实例文件',
    structureType: state.trussData.type || 'truss',
    type: state.trussData.type || 'truss',
    trussType: state.trussData.type || 'truss',
    version: '1.0',
    createdDate: new Date().toISOString(),
    parameters: {
      span: state.trussData.span || 7000,
      height1: state.trussData.height1 || 1000,
      height2: state.trussData.height2 || 1000,
      numPanels: state.trussData.numPanels || 12
    },
    members: state.memberParamsStore.map((params, index) => ({
      index,
      name: state.trussData.members[index][2],
      category: state.memberCategories[index],
      ...params
    })),
    categories: state.categoryConfigs,
    timestamp: new Date().toISOString()
  };

  const dataStr = JSON.stringify(exportData, null, 2);
  const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);
  const exportFileDefaultName = `${fileName}-instance.json`;

  const linkElement = document.createElement('a');
  linkElement.setAttribute('href', dataUri);
  linkElement.setAttribute('download', exportFileDefaultName);
  linkElement.click();

  console.log(`导出实例文件完成: ${exportFileDefaultName}`);
}