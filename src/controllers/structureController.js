import * as THREE from 'three';

// OrbitControls 将在需要时动态导入
let OrbitControls = null;

// 插件管理器
let pluginInitializer = null;
let pluginManager = null;

/**
 * 获取插件管理器
 */
export function getPluginManager() {
  return pluginManager;
}

/**
 * 使用插件生成桁架布局
 */
async function generateTrussWithPlugin(trussType, span, height1, height2, numPanels) {
  if (!pluginManager) {
    throw new Error('插件管理器未初始化');
  }

  try {
    const trussLayoutPlugin = pluginManager.getPlugin('TrussLayout');
    if (!trussLayoutPlugin) {
      throw new Error('TrussLayout插件未找到');
    }

    // 创建模板
    const template = {
      template_id: `truss_${trussType}_${Date.now()}`,
      metadata: {
        name: `${trussType}桁架`,
        description: `使用插件生成的${trussType}桁架`,
        version: '2.0.0'
      },
      layout_config: {
        structure_type: 'truss',
        type: trussType
      },
      layout_params: {
        span,
        height1,
        height2,
        numPanels
      },
      member_configs: state.categoryConfigs || {}
    };

    // 使用插件生成布局
    const layout = await trussLayoutPlugin.generateLayout(template);
    console.log('✅ 使用插件成功生成桁架布局:', layout);
    return layout;

  } catch (error) {
    console.error('插件生成桁架布局失败:', error);
    // 回退到简化版本
    return Layout_getTrussData(trussType, span, height1, height2, numPanels);
  }
}
import { createCLipShape as ShapeFactory_createCLipShape } from '../profiles/shapeFactory.js';
import { getTrussData as Layout_getTrussData } from '../layout/truss.js';
import { getWallData as Layout_getWallData } from '../layout/wall.js';
import { colorForType } from '../render/materials.js';
import { createMember as Render_createMember } from '../render/members.js';
import { getDefaultCategories, getMemberTypeConfigs, getConnectionRuleConfigs } from '../config/categories.js';
import { configLoader } from '../config/configLoader.js';
import { createDefaultTemplate, getCurrentEditParameters } from '../templates/defaultTemplates.js';

const state = {
  scene: null,
  camera: null,
  renderer: null,
  controls: null,
  trussData: null,
  memberMeshes: new THREE.Group(),
  selectedMemberIndex: null,
  memberParamsStore: [],
  memberCategories: [],
  categoryConfigs: {},
  currentStructureType: 'truss',
  currentTypeStrategy: 'warren',
  currentConnectionStrategy: 'standard',
  memberTypeConfigs: {},
  connectionRuleConfigs: {},
  initialized: false
};

const PENETRATION_POINTS = {
  WebCenter: { desc: '1. 腹板中心 (几何中心)', key: 'WC' },
  OuterWebMid: { desc: '2. 腹板外侧中点', key: 'OWM' },
  InnerWebMid: { desc: '3. 腹板内侧中点', key: 'IWM' },
  TopFlangeCenterline: { desc: '4. 上翼缘中心线', key: 'TFC' },
  BottomFlangeCenterline: { desc: '5. 下翼缘中心线', key: 'BFC' },
  TopLipCenter: { desc: '6. 上唇边中心', key: 'TLC' },
  BottomLipCenter: { desc: '7. 下唇边中心', key: 'BLC' },
};

/**
 * 初始化默认类别配置 - 新版本基于配置加载器
 */
export async function initializeDefaultCategories() {
  // 获取当前激活标签页的结构类型
  const editTypeSel = document.getElementById('editStructureType');
  const genTypeSel = document.getElementById('genStructureType');

  // 优先使用编辑任务标签页中的结构类型，如果不存在则使用生成任务标签页中的
  const currentType = editTypeSel ? editTypeSel.value : (genTypeSel ? genTypeSel.value : 'truss');

  state.currentStructureType = currentType;
  console.log(`初始化配置，结构类型: ${currentType}`);

  try {
    // 等待配置加载完成
    await configLoader.waitForLoad();

    // 设置结构类型
    configLoader.setStructureType(currentType);

    // 获取杆件类型和连接规则配置
    state.memberTypeConfigs = configLoader.getMemberTypes();
    state.connectionRuleConfigs = configLoader.getConnectionRules();

    console.log('加载的杆件类型配置:', Object.keys(state.memberTypeConfigs));
    console.log('加载的连接规则配置:', Object.keys(state.connectionRuleConfigs));

    // 初始化空的杆件配置，将在生成结构时根据实际使用的杆件类型填充
    state.categoryConfigs = {};

    state.initialized = true;

    // 更新界面
    updateCategoryList();
    updateMemberConfigInterface();
    populateStrategySelectors();

  } catch (error) {
    console.error('Failed to initialize categories:', error);
    showMessage('配置加载失败，请刷新页面重试', 'error');
  }
}

/**
 * 更新杆件配置界面 - 新版本
 */
export function updateMemberConfigInterface() {
  const configContainer = document.getElementById('memberConfigContainer');
  if (!configContainer) return;

  configContainer.innerHTML = '';

  // 标题
  const title = document.createElement('h3');
  title.textContent = '杆件参数配置';
  configContainer.appendChild(title);

  // 策略选择区域
  const strategySection = createStrategySelectionSection();
  configContainer.appendChild(strategySection);

  // 杆件类型配置区域
  for (const [typeKey, typeConfig] of Object.entries(state.memberTypeConfigs)) {
    const configItem = createMemberConfigItem(typeKey, typeConfig);
    configContainer.appendChild(configItem);
  }
}

/**
 * 创建策略选择区域
 */
function createStrategySelectionSection() {
  const section = document.createElement('div');
  section.className = 'strategy-section';
  section.innerHTML = `
    <h4>布局策略</h4>
    <div class="strategy-row">
      <label>类型分配策略:</label>
      <select id="typeStrategySelect"></select>
    </div>
    <div class="strategy-row">
      <label>连接规则策略:</label>
      <select id="connectionStrategySelect"></select>
    </div>
  `;

  // 填充策略选项
  const typeStrategySelect = section.querySelector('#typeStrategySelect');
  const connectionStrategySelect = section.querySelector('#connectionStrategySelect');

  const typeStrategies = configLoader.getAvailableTypeStrategies();
  const connectionStrategies = configLoader.getAvailableConnectionStrategies();

  typeStrategies.forEach(strategy => {
    const option = document.createElement('option');
    option.value = strategy.key;
    option.textContent = `${strategy.name} - ${strategy.description}`;
    if (strategy.key === state.currentTypeStrategy) option.selected = true;
    typeStrategySelect.appendChild(option);
  });

  connectionStrategies.forEach(strategy => {
    const option = document.createElement('option');
    option.value = strategy.key;
    option.textContent = `${strategy.name} - ${strategy.description}`;
    if (strategy.key === state.currentConnectionStrategy) option.selected = true;
    connectionStrategySelect.appendChild(option);
  });

  // 添加事件监听
  typeStrategySelect.addEventListener('change', (e) => {
    state.currentTypeStrategy = e.target.value;
    updateStructure(); // 重新生成结构
  });

  connectionStrategySelect.addEventListener('change', (e) => {
    state.currentConnectionStrategy = e.target.value;
    updateStructure(); // 重新生成结构
  });

  return section;
}

/**
 * 创建杆件配置项
 */
function createMemberConfigItem(typeKey, typeConfig) {
  const configDiv = document.createElement('div');
  configDiv.className = 'member-config-item';

  // 类型名称（不可编辑）
  const typeName = document.createElement('h4');
  typeName.textContent = `${typeConfig.name} (${typeKey})`;
  configDiv.appendChild(typeName);

  // 1. 截面参数配置
  const profileSection = createProfileConfigSection(typeKey, typeConfig);
  configDiv.appendChild(profileSection);

  // 2. 连接规则配置（增强版）
  const connectionSection = createConnectionConfigSection(typeKey, typeConfig);
  configDiv.appendChild(connectionSection);

  // 3. 材料属性配置
  const materialSection = createMaterialConfigSection(typeKey, typeConfig);
  configDiv.appendChild(materialSection);

  return configDiv;
}

/**
 * 创建截面参数配置区域
 */
function createProfileConfigSection(typeKey, typeConfig) {
  const section = document.createElement('div');
  section.className = 'config-section';
  section.innerHTML = '<h5>截面参数</h5>';

  const profile = typeConfig.default_profile;
  const profileTypes = configLoader.getProfileTypes();
  const profileType = profileTypes[profile.kind];

  if (!profileType) {
    section.innerHTML += '<p>不支持的截面类型</p>';
    return section;
  }

  // 截面类型选择
  const typeDiv = document.createElement('div');
  typeDiv.innerHTML = `<label>截面类型:</label> ${profileType.name}`;
  section.appendChild(typeDiv);

  // 参数输入框
  profileType.parameters.forEach(param => {
    const paramDiv = document.createElement('div');
    const paramDesc = profileType.param_descriptions[param];
    const value = profile.params[param] || '';

    paramDiv.innerHTML = `<label>${paramDesc}:</label>`;
    const input = document.createElement('input');
    input.type = 'number';
    input.value = value;
    input.step = '1';
    input.min = '1';
    input.dataset.memberType = typeKey;
    input.dataset.param = param;

    input.addEventListener('change', () => {
      updateMemberProfile(typeKey, param, parseFloat(input.value));
    });

    paramDiv.appendChild(input);
    section.appendChild(paramDiv);
  });

  return section;
}

/**
 * 创建连接规则配置区域
 */
function createConnectionConfigSection(typeKey, typeConfig) {
  const section = document.createElement('div');
  section.className = 'config-section';
  section.innerHTML = '<h5>连接规则</h5>';

  // 预设连接规则选择
  const presetDiv = document.createElement('div');
  presetDiv.innerHTML = '<label>预设连接规则:</label>';
  const presetSelect = document.createElement('select');
  presetSelect.dataset.memberType = typeKey;

  // 添加空选项
  const defaultOption = document.createElement('option');
  defaultOption.value = '';
  defaultOption.textContent = '使用默认规则';
  presetSelect.appendChild(defaultOption);

  // 添加可用的连接规则
  const connectionRules = configLoader.getAvailableConnectionRules();
  connectionRules.forEach(rule => {
    if (configLoader.validateConnectionRule(typeKey, rule.key)) {
      const option = document.createElement('option');
      option.value = rule.key;
      option.textContent = rule.name;
      if (rule.key === typeConfig.default_connection_rule) option.selected = true;
      presetSelect.appendChild(option);
    }
  });

  presetDiv.appendChild(presetSelect);
  section.appendChild(presetDiv);

  // 自定义配置区域
  const customDiv = document.createElement('div');
  customDiv.innerHTML = '<h6>自定义配置 (覆盖预设)</h6>';

  // 起点锚点选择
  const startAnchorDiv = document.createElement('div');
  startAnchorDiv.innerHTML = '<label>起点锚点:</label>';
  const startAnchorSelect = document.createElement('select');
  startAnchorSelect.dataset.memberType = typeKey;
  startAnchorSelect.dataset.config = 'start_anchor';

  typeConfig.available_anchors.forEach(anchor => {
    const option = document.createElement('option');
    option.value = anchor;
    const desc = configLoader.getAnchorDescriptions()[anchor];
    option.textContent = desc || anchor;
    startAnchorSelect.appendChild(option);
  });

  startAnchorDiv.appendChild(startAnchorSelect);
  customDiv.appendChild(startAnchorDiv);

  // 终点锚点选择
  const endAnchorDiv = document.createElement('div');
  endAnchorDiv.innerHTML = '<label>终点锚点:</label>';
  const endAnchorSelect = document.createElement('select');
  endAnchorSelect.dataset.memberType = typeKey;
  endAnchorSelect.dataset.config = 'end_anchor';

  typeConfig.available_anchors.forEach(anchor => {
    const option = document.createElement('option');
    option.value = anchor;
    const desc = configLoader.getAnchorDescriptions()[anchor];
    option.textContent = desc || anchor;
    endAnchorSelect.appendChild(option);
  });

  endAnchorDiv.appendChild(endAnchorSelect);
  customDiv.appendChild(endAnchorDiv);

  // 对齐方式选择
  const alignmentDiv = document.createElement('div');
  alignmentDiv.innerHTML = '<label>对齐方式:</label>';
  const alignmentTypes = configLoader.getAlignmentTypes();

  Object.entries(alignmentTypes).forEach(([key, type]) => {
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = `${typeKey}_alignment`;
    radio.value = key;
    radio.id = `${typeKey}_align_${key}`;
    if (key === 'center') radio.checked = true;

    const label = document.createElement('label');
    label.htmlFor = radio.id;
    label.textContent = type.name;

    alignmentDiv.appendChild(radio);
    alignmentDiv.appendChild(label);
  });

  customDiv.appendChild(alignmentDiv);

  section.appendChild(customDiv);

  // 事件监听：预设选择后自动填充配置
  presetSelect.addEventListener('change', (e) => {
    if (e.target.value) {
      const rule = configLoader.getConnectionRule(e.target.value);
      if (rule) {
        startAnchorSelect.value = rule.start_anchor;
        endAnchorSelect.value = rule.end_anchor;
        const alignmentRadio = customDiv.querySelector(`input[name="${typeKey}_alignment"][value="${rule.alignment}"]`);
        if (alignmentRadio) alignmentRadio.checked = true;
      }
    }
  });

  return section;
}

/**
 * 创建材料属性配置区域
 */
function createMaterialConfigSection(typeKey, typeConfig) {
  const section = document.createElement('div');
  section.className = 'config-section';
  section.innerHTML = '<h5>材料属性</h5>';

  // 材料等级选择
  const materialDiv = document.createElement('div');
  materialDiv.innerHTML = '<label>材料等级:</label>';
  const materialSelect = document.createElement('select');
  materialSelect.dataset.memberType = typeKey;

  const materials = configLoader.getMaterialGrades();
  Object.entries(materials).forEach(([key, material]) => {
    const option = document.createElement('option');
    option.value = key;
    option.textContent = `${material.name} (${material.description})`;
    if (key === typeConfig.default_material) option.selected = true;
    materialSelect.appendChild(option);
  });

  materialDiv.appendChild(materialSelect);
  section.appendChild(materialDiv);

  return section;
}

export function updateCategoryList() {
  const categoryList = document.getElementById('categoryList');
  if (!categoryList) return;
  categoryList.innerHTML = '';
  for (const key in state.categoryConfigs) {
    const categoryItem = document.createElement('div');
    categoryItem.className = 'category-item';
    const categoryName = document.createElement('span');
    categoryName.textContent = `${state.categoryConfigs[key].name} (${key})`;
    const editButton = document.createElement('button');
    editButton.textContent = '编辑';
    editButton.onclick = () => editCategory(key);
    categoryItem.appendChild(categoryName);
    categoryItem.appendChild(editButton);
    categoryList.appendChild(categoryItem);
  }
}

// 新增：更新编辑任务标签页中的类别列表
export function updateEditCategoryList() {
  const categoryList = document.getElementById('editCategoryList');
  if (!categoryList) {
    console.error('找不到editCategoryList元素');
    return;
  }

  console.log('更新编辑任务类别列表，当前categoryConfigs:', state.categoryConfigs);
  console.log('可用的类别数量:', Object.keys(state.categoryConfigs).length);

  categoryList.innerHTML = '';
  for (const key in state.categoryConfigs) {
    const categoryItem = document.createElement('div');
    categoryItem.className = 'category-item';
    const categoryName = document.createElement('span');
    categoryName.textContent = `${state.categoryConfigs[key].name} (${key})`;
    const editButton = document.createElement('button');
    editButton.textContent = '编辑';
    editButton.onclick = () => editCategory(key);
    categoryItem.appendChild(categoryName);
    categoryItem.appendChild(editButton);
    categoryList.appendChild(categoryItem);
  }
}

/**
 * 已移除 addCategory 函数
 * 在新架构中，不允许在前端创建新的杆件类型
 * 杆件类型由配置文件统一定义和管理
 */

/**
 * 更新杆件截面参数
 */
function updateMemberProfile(memberType, param, value) {
  if (!state.memberTypeConfigs[memberType]) return;

  if (!state.memberTypeConfigs[memberType].current_profile) {
    state.memberTypeConfigs[memberType].current_profile = {
      ...state.memberTypeConfigs[memberType].default_profile
    };
  }

  state.memberTypeConfigs[memberType].current_profile.params[param] = value;
  updateStructure(); // 重新生成结构
}

/**
 * 填充策略选择器
 */
function populateStrategySelectors() {
  // 填充生成任务的策略选择器
  const genTypeStrategySelect = document.getElementById('genTypeStrategySelect');
  const genConnectionStrategySelect = document.getElementById('genConnectionStrategySelect');

  if (genTypeStrategySelect) {
    genTypeStrategySelect.innerHTML = '';
    const typeStrategies = configLoader.getAvailableTypeStrategies();
    typeStrategies.forEach(strategy => {
      const option = document.createElement('option');
      option.value = strategy.key;
      option.textContent = strategy.name;
      if (strategy.key === state.currentTypeStrategy) option.selected = true;
      genTypeStrategySelect.appendChild(option);
    });
  }

  if (genConnectionStrategySelect) {
    genConnectionStrategySelect.innerHTML = '';
    const connectionStrategies = configLoader.getAvailableConnectionStrategies();
    connectionStrategies.forEach(strategy => {
      const option = document.createElement('option');
      option.value = strategy.key;
      option.textContent = strategy.name;
      if (strategy.key === state.currentConnectionStrategy) option.selected = true;
      genConnectionStrategySelect.appendChild(option);
    });
  }
}

/**
 * 获取当前杆件的配置参数
 */
export function getCurrentMemberConfig(memberType) {
  const typeConfig = state.memberTypeConfigs[memberType];
  const categoryConfig = state.categoryConfigs[memberType];

  if (!typeConfig || !categoryConfig) return null;

  // 使用当前配置或默认配置
  const profile = typeConfig.current_profile || typeConfig.default_profile;
  const connectionRule = categoryConfig.connectionRule || typeConfig.default_connection_rule;
  const ruleConfig = connectionRule ? configLoader.getConnectionRule(connectionRule) : null;

  return {
    profile: profile,
    material: categoryConfig.material || typeConfig.default_material,
    connectionRule: {
      rule: connectionRule,
      config: ruleConfig,
      customConfig: {
        start_anchor: categoryConfig.start_anchor || ruleConfig?.start_anchor || 'axis_center',
        end_anchor: categoryConfig.end_anchor || ruleConfig?.end_anchor || 'axis_center',
        alignment: categoryConfig.alignment || ruleConfig?.alignment || 'center',
        rotation_deg: categoryConfig.rotationDeg || ruleConfig?.rotation_deg || 0,
        overlap_length: categoryConfig.overlap_length || ruleConfig?.overlap_length || 0
      }
    }
  };
}

/**
 * 更新结构 - 使用新的布局算法
 */
async function updateStructure() {
  if (!state.initialized) {
    console.warn('Configuration not initialized, skipping update');
    return;
  }

  try {
    // 获取当前结构类型
    const currentStructureType = state.currentStructureType;

    if (currentStructureType === 'truss') {
      await updateTrussStructure();
    } else if (currentStructureType === 'wall') {
      await updateWallStructure();
    }

    // 重新构建模型
    rebuildModel();

  } catch (error) {
    console.error('Failed to update structure:', error);
    showMessage('结构更新失败', 'error');
  }
}

/**
 * 更新桁架结构
 */
async function updateTrussStructure() {
  // 获取桁架参数
  const editTrussType = document.getElementById('editTrussType');
  const editSpan = document.getElementById('editSpan');
  const editHeight1 = document.getElementById('editHeight1');
  const editHeight2 = document.getElementById('editHeight2');
  const editNumPanels = document.getElementById('editNumPanels');

  const trussType = editTrussType ? editTrussType.value : document.getElementById('trussType').value;

  let span = editSpan ? parseFloat(editSpan.value) : parseFloat(document.getElementById('span').value);
  let height1 = editHeight1 ? parseFloat(editHeight1.value) : parseFloat(document.getElementById('height1').value);
  let height2 = editHeight2 ? parseFloat(editHeight2.value) : parseFloat(document.getElementById('height2').value);
  let numPanels = editNumPanels ? parseInt(editNumPanels.value) : parseInt(document.getElementById('numPanels').value);

  // 使用新的布局算法
  state.trussData = await Layout_getTrussData(
    trussType, span, height1, height2, numPanels,
    state.currentTypeStrategy, state.currentConnectionStrategy
  );

  // 初始化类别配置
  initializeConfigsFromGeneratedStructure(state.trussData);

  // 初始化杆件参数存储
  initializeMemberParams(state.trussData.members.length);

  // 更新选择器
  // populateMemberSelector() - 已移除，不再需要更新杆件选择器
  state.selectedMemberIndex = 0;

  // 更新编辑任务标签页中的杆件选择器
  const editMemberSelector = document.getElementById('editMemberSelector');
  if (editMemberSelector) {
    editMemberSelector.value = state.selectedMemberIndex;
  }

  // 更新原有杆件选择器
  const memberSelector = document.getElementById('memberSelector');
  if (memberSelector) {
    memberSelector.value = state.selectedMemberIndex;
  }

  // 更新类别列表
  updateCategoryList();
  updateEditCategoryList();

  // loadMemberParams() - 已移除，不再需要加载单个杆件参数
}

/**
 * 更新墙架结构
 */
async function updateWallStructure() {
  // 获取墙架参数
  const editWidth = document.getElementById('editWidth');
  const editHeight = document.getElementById('editHeight');
  const editStudSpacing = document.getElementById('editStudSpacing');

  let width = editWidth ? parseFloat(editWidth.value) : parseFloat(document.getElementById('width').value);
  let height = editHeight ? parseFloat(editHeight.value) : parseFloat(document.getElementById('height').value);
  let studSpacing = editStudSpacing ? parseFloat(editStudSpacing.value) : parseFloat(document.getElementById('studSpacing').value);

  const openingStudSpacing = 300; // 固定值
  const openings = []; // TODO: 从界面获取开孔信息

  // 生成墙架数据
  state.trussData = Layout_getWallData(width, height, studSpacing, openingStudSpacing, openings);

  // 初始化类别配置
  initializeConfigsFromGeneratedStructure(state.trussData);

  // 初始化杆件参数存储
  initializeMemberParams(state.trussData.members.length);

  // 更新选择器
  // populateMemberSelector() - 已移除，不再需要更新杆件选择器
  state.selectedMemberIndex = 0;

  // 更新选择器
  const memberSelector = document.getElementById('memberSelector');
  if (memberSelector) {
    memberSelector.value = state.selectedMemberIndex;
  }

  // 更新编辑任务标签页中的杆件选择器
  const editMemberSelector = document.getElementById('editMemberSelector');
  if (editMemberSelector) {
    editMemberSelector.value = state.selectedMemberIndex;
  }

  // 更新类别列表
  updateCategoryList();
  updateEditCategoryList();

  // loadMemberParams() - 已移除，不再需要加载单个杆件参数
}

export function editCategory(key) {
  console.log('编辑类别被点击，key:', key, 'categoryConfigs数量:', Object.keys(state.categoryConfigs).length);

  const config = state.categoryConfigs[key];
  if (!config) {
    console.error('找不到类别配置，key:', key, '可用keys:', Object.keys(state.categoryConfigs));
    alert(`找不到类别 "${key}" 的配置，请先生成结构`);
    return;
  }

  // 统计该类别的杆件数量
  const memberCount = state.memberCategories.filter(category => category === key).length;

  const form = document.createElement('div');
  form.style.position = 'fixed';
  form.style.top = '50%';
  form.style.left = '50%';
  form.style.transform = 'translate(-50%, -50%)';
  form.style.backgroundColor = 'white';
  form.style.padding = '20px';
  form.style.borderRadius = '8px';
  form.style.boxShadow = '0 4px 8px rgba(0,0,0,0.2)';
  form.style.zIndex = '1000';
  form.style.width = '350px';
  form.innerHTML = `
    <h3>编辑类别: ${config.name}</h3>
    <p style="color: #666; font-size: 14px; margin-bottom: 15px;">该类别有 ${memberCount} 个杆件，保存后将自动更新所有同类杆件</p>
    <label>类别名称:</label>
    <input type="text" id="editCategoryName" value="${config.name}">
    <label>腹板高度 H (mm):</label>
    <input type="number" id="editCategoryH" value="${config.H}" min="50" max="300" step="5">
    <label>翼缘宽度 B (mm):</label>
    <input type="number" id="editCategoryB" value="${config.B}" min="20" max="100" step="5">
    <label>厚度 T (mm):</label>
    <input type="number" id="editCategoryT" value="${config.T}" min="1" max="5" step="0.5">
    <label>唇边长度 L (mm):</label>
    <input type="number" id="editCategoryL" value="${config.L}" min="5" max="30" step="1">
    <label>穿透点:</label>
    <select id="editCategoryPiercePoint">
      ${Object.entries(PENETRATION_POINTS).map(([k, desc]) => `<option value="${k}" ${config.piercePointKey === k ? 'selected' : ''}>${desc.desc}</option>`).join('')}
    </select>
    <label>旋转角度 (度):</label>
    <input type="number" id="editCategoryRotation" value="${config.rotationDeg}" min="-180" max="180" step="5">
    <label>对齐方式:</label>
    <div class="radio-group">
      <div class="radio-option"><input type="radio" id="editAlignStart" name="editAlignment" value="start" ${config.alignment === 'start' ? 'checked' : ''}><label for="editAlignStart">起始端点</label></div>
      <div class="radio-option"><input type="radio" id="editAlignCenter" name="editAlignment" value="center" ${config.alignment === 'center' ? 'checked' : ''}><label for="editAlignCenter">杆件中心</label></div>
      <div class="radio-option"><input type="radio" id="editAlignEnd" name="editAlignment" value="end" ${config.alignment === 'end' ? 'checked' : ''}><label for="editAlignEnd">终点端点</label></div>
    </div>
    <div class="button-group">
      <button id="saveCategoryEdit" style="background: #007bff; color: white;">应用到所有同类杆件</button>
      <button id="cancelCategoryEdit">取消</button>
    </div>
  `;
  document.body.appendChild(form);

  document.getElementById('saveCategoryEdit').onclick = () => {
    // 更新类别配置
    config.name = document.getElementById('editCategoryName').value;
    config.H = parseFloat(document.getElementById('editCategoryH').value);
    config.B = parseFloat(document.getElementById('editCategoryB').value);
    config.T = parseFloat(document.getElementById('editCategoryT').value);
    config.L = parseFloat(document.getElementById('editCategoryL').value);
    config.piercePointKey = document.getElementById('editCategoryPiercePoint').value;
    config.rotationDeg = parseFloat(document.getElementById('editCategoryRotation').value);
    const alignmentRadio = document.querySelector('input[name="editAlignment"]:checked');
    if (alignmentRadio) config.alignment = alignmentRadio.value;

    // 应用到所有同类杆件
    let updatedCount = 0;
    state.memberCategories.forEach((category, index) => {
      if (category === key) {
        state.memberParamsStore[index] = { ...config };
        updatedCount++;
      }
    });

    // 更新界面
    updateCategoryList();
    updateEditCategoryList();
    // populateMemberSelector() - 已移除，不再需要更新杆件选择器 // 更新杆件选择器显示

    // 如果当前选中的杆件属于该类别，更新参数输入框
    if (state.selectedMemberIndex !== null && state.memberCategories[state.selectedMemberIndex] === key) {
      // loadMemberParams() - 已移除，不再需要加载单个杆件参数
    }

    // 重新生成3D模型
    rebuildModel();

    document.body.removeChild(form);
    showMessage(`类别 "${config.name}" 已更新，已应用到 ${updatedCount} 个杆件`, 'success');
  };

  document.getElementById('cancelCategoryEdit').onclick = () => {
    document.body.removeChild(form);
  };
}

// 已移除 deleteCategory 函数
// 在新架构中，不允许在前端删除杆件类型

// 已移除 applyCategoryToSelected 函数
// 杆件选择功能已不再需要，通过类别编辑对话框来管理

export function exportConfig() {
  // 使用四层架构的模板导出功能
  exportAsTemplate();
}

export async function exportAsTemplate() {
  try {
    // 获取当前编辑参数
    const currentParams = await getCurrentEditParameters();
    if (!currentParams) {
      showMessage('获取当前参数失败', 'error');
      return;
    }

    // 获取模板名称和描述
    const templateName = document.getElementById('editTemplateName')?.value || '未命名模板';
    const templateDescription = document.getElementById('editTemplateDescription')?.value ||
      (currentParams.structureType === 'truss' ? '桁架结构模板' : '墙体结构模板');

    console.log('导出模板 - 当前参数:', currentParams);

    // 创建基于四层架构的模板
    const { createDefaultTemplate } = await import('../templates/defaultTemplates.js');
    const template = await createDefaultTemplate({
      structureType: currentParams.structureType,
      trussType: currentParams.trussType,
      span: currentParams.span,
      height1: currentParams.height1,
      height2: currentParams.height2,
      numPanels: currentParams.numPanels,
      wallWidth: currentParams.wallWidth,
      wallHeight: currentParams.wallHeight,
      studSpacing: currentParams.studSpacing,
      openingStudSpacing: currentParams.openingStudSpacing,
      openings: currentParams.openings
    });

    // 更新模板的元数据
    template.metadata.name = templateName;
    template.metadata.description = templateDescription;

    // 应用当前的member_configs覆盖
    if (Object.keys(currentParams.member_configs).length > 0) {
      template.member_configs = { ...template.member_configs, ...currentParams.member_configs };
    }

    // 添加兼容性格式，确保导入时能正确识别
    template.name = templateName;
    template.description = templateDescription;
    template.structureType = currentParams.structureType;
    template.type = currentParams.trussType;
    template.trussType = currentParams.trussType;
    template.parameters = {
      span: currentParams.span,
      height1: currentParams.height1,
      height2: currentParams.height2,
      numPanels: currentParams.numPanels,
      wallWidth: currentParams.wallWidth,
      wallHeight: currentParams.wallHeight,
      studSpacing: currentParams.studSpacing,
      openingStudSpacing: currentParams.openingStudSpacing,
      openings: currentParams.openings
    };

    console.log('导出的模板数据:', template);

    // 导出模板文件
    const dataStr = JSON.stringify(template, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    const exportFileDefaultName = `${templateName}-template.json`;
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();

    showMessage(`模板 "${templateName}" 导出成功`, 'success');
  } catch (error) {
    console.error('模板导出失败:', error);
    showMessage('模板导出失败: ' + error.message, 'error');
  }
}

export function importConfig(file) {
  const reader = new FileReader();
  reader.onload = function(e) {
    try {
      const configData = JSON.parse(e.target.result);
      if (!configData.categories) { showMessage('无效的配置文件格式', 'error'); return; }
      const state = getState();
      for (const key in configData.categories) state.categoryConfigs[key] = configData.categories[key];
      updateCategoryList();
      showMessage('配置文件导入成功', 'success');
    } catch (error) { showMessage('配置文件解析失败: ' + error.message, 'error'); }
  };
  reader.readAsText(file);
}

export function populatePierceSelector() {
  // 更新编辑任务标签页中的穿透点选择器
  const editSelector = document.getElementById('editPiercePointKey');
  if (editSelector) {
    editSelector.innerHTML = '';
    for (const key in PENETRATION_POINTS) {
      const option = document.createElement('option');
      option.value = key;
      option.textContent = PENETRATION_POINTS[key].desc;
      editSelector.appendChild(option);
    }
  }
  
  // 更新生成任务标签页中的穿透点选择器
  const genSelector = document.getElementById('genPiercePointKey');
  if (genSelector) {
    genSelector.innerHTML = '';
    for (const key in PENETRATION_POINTS) {
      const option = document.createElement('option');
      option.value = key;
      option.textContent = PENETRATION_POINTS[key].desc;
      genSelector.appendChild(option);
    }
  }
  
  // 保持原有的选择器更新逻辑以兼容旧代码
  const selector = document.getElementById('piercePointKey');
  if (selector) {
    selector.innerHTML = '';
    for (const key in PENETRATION_POINTS) {
      const option = document.createElement('option');
      option.value = key;
      option.textContent = PENETRATION_POINTS[key].desc;
      selector.appendChild(option);
    }
  }
}

// 初始化杆件参数 - 基于新四层架构
export function initializeMemberParams(numMembers) {
  state.memberParamsStore.length = 0;
  state.memberCategories.length = 0;

  console.log(`初始化 ${numMembers} 个杆件参数...`);
  console.log('可用的杆件类型配置:', Object.keys(state.memberTypeConfigs));

  for (let i = 0; i < numMembers; i++) {
    console.log(`处理杆件 ${i}:`, state.trussData.members[i]);
    const memberInfo = getMemberInfo(state.trussData.members[i], i);

    if (!memberInfo) {
      console.error(`无法获取杆件 ${i} 的信息，使用默认配置`);
      console.error(`杆件 ${i} 原始数据:`, state.trussData.members[i]);
      state.memberParamsStore[i] = getDefaultMemberParams();
      state.memberCategories[i] = 'UNKNOWN';
      continue;
    }

    const memberType = memberInfo.type;
    console.log(`杆件 ${i}: 类型=${memberType}, 名称=${memberInfo.name}`);

    // 获取杆件类型的默认配置
    const memberConfig = getMemberTypeConfig(memberType);

    // 如果有模板配置，使用模板配置覆盖默认值
    const templateConfig = state.categoryConfigs[memberType];

    const finalConfig = {
      ...memberConfig,
      ...(templateConfig || {}),
      // 确保所有必需字段都有值
      piercePointKey: templateConfig?.piercePointKey || memberConfig.piercePointKey || 'axis_center',
      rotationDeg: templateConfig?.rotationDeg || memberConfig.rotationDeg || 0,
      alignment: templateConfig?.alignment || memberConfig.alignment || 'center'
    };

    state.memberParamsStore.push(finalConfig);
    state.memberCategories[i] = memberType;

    console.log(`杆件 ${i} 配置完成:`, {
      type: memberType,
      H: finalConfig.H,
      B: finalConfig.B,
      T: finalConfig.T,
      material: finalConfig.material,
      connectionRule: finalConfig.connectionRule
    });
  }

  console.log('杆件参数初始化完成，总数:', state.memberParamsStore.length);
}

// 获取杆件类型的默认配置
function getMemberTypeConfig(memberType) {
  if (!state.memberTypeConfigs || !state.memberTypeConfigs[memberType]) {
    console.warn(`杆件类型 ${memberType} 没有配置，使用默认值`);
    return getDefaultMemberParams();
  }

  const typeConfig = state.memberTypeConfigs[memberType];
  const profileParams = typeConfig.default_profile?.params || {};

  // 根据截面类型映射参数
  let H = 150, B = 50, T = 2.5, L = 15;

  switch (typeConfig.default_profile?.kind) {
    case 'C':
    case 'U':
      H = profileParams.web_depth || 150;
      B = profileParams.flange_width || 50;
      T = profileParams.thickness || 2.5;
      L = profileParams.lip_width || 15;
      break;
    case 'RECT':
      H = profileParams.depth || 150;
      B = profileParams.width || 50;
      T = profileParams.thickness || 2.5;
      L = 0; // 矩形截面没有卷边
      break;
    case 'LIP':
      H = profileParams.depth || 150;
      B = profileParams.width || 50;
      T = profileParams.thickness || 2.5;
      L = profileParams.lip_width || 15;
      break;
    default:
      console.warn(`未知的截面类型: ${typeConfig.default_profile?.kind}`);
  }

  return {
    H,
    B,
    T,
    L,
    piercePointKey: typeConfig.default_profile?.default_anchor || 'axis_center',
    rotationDeg: 0,
    alignment: 'center',
    material: typeConfig.default_material || 'S280',
    connectionRule: typeConfig.default_connection_rule || 'center_to_center'
  };
}

// 获取默认杆件参数
function getDefaultMemberParams() {
  return {
    H: 150,        // 腹板高度 (mm)
    B: 50,         // 翼缘宽度 (mm)
    T: 2.5,        // 厚度 (mm)
    L: 15,         // 唇边长度 (mm)
    piercePointKey: 'axis_center',
    rotationDeg: 0,
    alignment: 'center',
    material: 'S280',
    connectionRule: 'center_to_center'
  };
}

// 根据生成的结构数据初始化配置
function initializeConfigsFromGeneratedStructure(structureData) {
  // 清空现有配置
  state.categoryConfigs = {};

  console.log('分析生成的结构数据，提取杆件类型...');

  // 提取所有实际使用的杆件类型 - 直接从杆件对象中提取，不依赖getMemberInfo
  const usedMemberTypes = new Set();
  structureData.members.forEach((member, index) => {
    if (member.type) {
      usedMemberTypes.add(member.type);
      console.log(`发现杆件类型: ${member.type} (杆件 ${index})`);
    } else {
      console.warn(`杆件 ${index} 没有类型信息:`, member);
    }
  });

  console.log('实际使用的杆件类型:', Array.from(usedMemberTypes));

  // 为每个使用的杆件类型创建配置
  for (const memberType of usedMemberTypes) {
    // 查找第一个该类型的杆件，获取其实际应用的参数
    let sampleMember = null;
    for (const member of structureData.members) {
      if (member.type === memberType) {
        sampleMember = member;
        break;
      }
    }

    console.log(`为杆件类型 ${memberType} 创建配置，使用样本杆件:`, sampleMember);

    let H = 150, B = 50, T = 2.5, L = 15;
    let material = 'S280';
    let connectionRule = 'center_to_center';
    let piercePointKey = 'axis_center';
    let rotationDeg = 0;
    let alignment = 'center';

    // 如果找到了样本杆件，从中提取实际应用的参数
    if (sampleMember) {
      // 从 profile 中提取截面参数
      if (sampleMember.profile) {
        const profileParams = sampleMember.profile.params || {};
        H = profileParams.depth || profileParams.web_depth || 150;
        B = profileParams.width || profileParams.flange_width || 50;
        T = profileParams.thickness || 2.5;
        L = profileParams.lip_length || profileParams.lip_width || 15;
        console.log(`从样本杆件提取截面参数: H=${H}, B=${B}, T=${T}, L=${L}`);
      }

      // 从杆件对象中提取材料
      if (sampleMember.material) {
        material = sampleMember.material;
        console.log(`从样本杆件提取材料: ${material}`);
      }

      // 从 connectionRule 中提取连接参数
      if (sampleMember.connectionRule) {
        if (typeof sampleMember.connectionRule === 'object') {
          // 新格式：对象
          connectionRule = sampleMember.connectionRule.rule || 'center_to_center';
          alignment = sampleMember.connectionRule.alignment || 'center';
          piercePointKey = sampleMember.connectionRule.start_anchor || 'axis_center';
          rotationDeg = sampleMember.connectionRule.rotation_deg || 0;
          console.log(`从样本杆件提取连接参数(对象格式):`, {
            connectionRule, alignment, piercePointKey, rotationDeg
          });
        } else {
          // 旧格式：字符串
          connectionRule = sampleMember.connectionRule;
          console.log(`从样本杆件提取连接参数(字符串格式): ${connectionRule}`);
        }
      }
    } else {
      // 如果没有找到样本杆件，使用配置系统的默认值
      if (state.memberTypeConfigs && state.memberTypeConfigs[memberType]) {
        const typeConfig = state.memberTypeConfigs[memberType];
        const profileParams = typeConfig.default_profile?.params || {};

        switch (typeConfig.default_profile?.kind) {
          case 'C':
          case 'U':
            H = profileParams.web_depth || 150;
            B = profileParams.flange_width || 50;
            T = profileParams.thickness || 2.5;
            L = profileParams.lip_width || 15;
            break;
          case 'RECT':
            H = profileParams.depth || 150;
            B = profileParams.width || 50;
            T = profileParams.thickness || 2.5;
            L = 0;
            break;
          case 'LIP':
            H = profileParams.depth || 150;
            B = profileParams.width || 50;
            T = profileParams.thickness || 2.5;
            L = profileParams.lip_width || 15;
            break;
          default:
            console.warn(`杆件类型 ${memberType}: 未知的截面类型 ${typeConfig.default_profile?.kind}`);
        }

        material = typeConfig.default_material || 'S280';
        connectionRule = typeConfig.default_connection_rule || 'center_to_center';
        piercePointKey = typeConfig.default_profile?.default_anchor || 'axis_center';
        console.log(`使用配置系统默认值:`, { H, B, T, L, material, connectionRule });
      }
    }

    // 获取类型配置名称
    const typeConfig = state.memberTypeConfigs?.[memberType];
    const typeName = typeConfig?.name || memberType;

    state.categoryConfigs[memberType] = {
      name: typeName,
      H,
      B,
      T,
      L,
      material,
      connectionRule,
      piercePointKey,
      rotationDeg,
      alignment
    };

    console.log(`最终创建的类别配置 ${memberType}:`, state.categoryConfigs[memberType]);
  }

  console.log('杆件类型配置初始化完成，配置数:', Object.keys(state.categoryConfigs).length);
}

// 已移除 populateMemberSelector 函数
// 杆件选择功能已不再需要

// 已移除 loadMemberParams 函数
// 杆件参数加载功能已不再需要，因为通过类别编辑对话框来管理

// 已移除 saveCurrentParamsToStore 函数
// 杆件参数保存功能已不再需要，因为通过类别编辑对话框来管理

export function updateHeightInputs(trussType) {
  // 更新编辑任务标签页中的高度输入框
  const editH1Group = document.getElementById('editHeight1Group');
  const editH2Group = document.getElementById('editHeight2Group');
  const editH1Label = editH1Group ? editH1Group.querySelector('label') : null;
  
  if (editH1Group && editH2Group && editH1Label) {
    if (trussType === 'pitched') {
      editH1Group.style.display = 'block';
      editH2Group.style.display = 'block';
      editH1Label.textContent = '低端高度 H1 (mm)';
    } else {
      editH1Group.style.display = 'block';
      editH2Group.style.display = 'none';
      editH1Label.textContent = '桁架高度 (mm)';
      const editHeight2 = document.getElementById('editHeight2');
      const editHeight1 = document.getElementById('editHeight1');
      if (editHeight2 && editHeight1) {
        editHeight2.value = editHeight1.value;
      }
    }
  }
  
  // 保持原有的高度输入框更新逻辑以兼容旧代码
  const h1Group = document.getElementById('height1Group');
  const h2Group = document.getElementById('height2Group');
  const h1Label = h1Group ? h1Group.querySelector('label') : null;
  
  if (h1Group && h2Group && h1Label) {
    if (trussType === 'pitched') {
      h1Group.style.display = 'block';
      h2Group.style.display = 'block';
      h1Label.textContent = '低端高度 H1 (mm)';
    } else {
      h1Group.style.display = 'block';
      h2Group.style.display = 'none';
      h1Label.textContent = '桁架高度 (mm)';
      const height2 = document.getElementById('height2');
      const height1 = document.getElementById('height1');
      if (height2 && height1) {
        height2.value = height1.value;
      }
    }
  }
}

export async function updateTrussModel() {
  // saveCurrentParamsToStore() - 已移除，参数现在通过类别编辑对话框管理
  
  // 优先从编辑任务标签页获取结构类型
  const editTypeSel = document.getElementById('editStructureType');
  const genTypeSel = document.getElementById('genStructureType');
  const typeSel = editTypeSel || genTypeSel || document.getElementById('structureType');
  const type = typeSel ? typeSel.value : 'truss';
  
  if (type === 'wall') {
    // 优先从编辑任务标签页获取墙体参数
    const editWallWidth = document.getElementById('editWallWidth');
    const editWallHeight = document.getElementById('editWallHeight');
    const editStudSpacing = document.getElementById('editStudSpacing');
    const editOpeningStudSpacing = document.getElementById('editOpeningStudSpacing');
    const editOpeningsJson = document.getElementById('editOpeningsJson');
    
    let width = editWallWidth ? parseFloat(editWallWidth.value) : parseFloat(document.getElementById('wallWidth').value);
    let height = editWallHeight ? parseFloat(editWallHeight.value) : parseFloat(document.getElementById('wallHeight').value);
    let studSpacing = editStudSpacing ? parseFloat(editStudSpacing.value) : parseFloat(document.getElementById('studSpacing').value);
    let openingStudSpacing = editOpeningStudSpacing ? parseFloat(editOpeningStudSpacing.value) : parseFloat(document.getElementById('openingStudSpacing').value);
    
    let openings = [];
    try { 
      openings = editOpeningsJson ? JSON.parse(editOpeningsJson.value) : JSON.parse(document.getElementById('openingsJson').value); 
    } catch(e) { openings = []; }
    
    state.trussData = Layout_getWallData(width, height, studSpacing, openingStudSpacing, openings);
  } else {
    // 优先从编辑任务标签页获取桁架参数
    const editTrussType = document.getElementById('editTrussType');
    const editSpan = document.getElementById('editSpan');
    const editHeight1 = document.getElementById('editHeight1');
    const editHeight2 = document.getElementById('editHeight2');
    const editNumPanels = document.getElementById('editNumPanels');
    
    const trussType = editTrussType ? editTrussType.value : document.getElementById('trussType').value;
    updateHeightInputs(trussType);
    
    let span = editSpan ? parseFloat(editSpan.value) : parseFloat(document.getElementById('span').value);
    let height1 = editHeight1 ? parseFloat(editHeight1.value) : parseFloat(document.getElementById('height1').value);
    let height2 = editHeight2 ? parseFloat(editHeight2.value) : parseFloat(document.getElementById('height2').value);
    let numPanels = editNumPanels ? parseInt(editNumPanels.value) : parseInt(document.getElementById('numPanels').value);
    
    // 使用插件生成桁架布局
    try {
      state.trussData = await generateTrussWithPlugin(trussType, span, height1, height2, numPanels);
      
      // 修复节点数据，确保position是有效的Vector3对象
      if (state.trussData && state.trussData.nodes) {
        state.trussData.nodes.forEach(node => {
          if (node.position && typeof node.position === 'object') {
            // 检查position是否具有Vector3的属性
            if (typeof node.position.x === 'number' && 
                typeof node.position.y === 'number' && 
                typeof node.position.z === 'number') {
              // 确保是THREE.Vector3实例
              if (!(node.position instanceof THREE.Vector3)) {
                const vector3 = new THREE.Vector3(node.position.x, node.position.y, node.position.z);
                node.position = vector3;
                console.log(`🔧 修复节点 ${node.id} 的position对象`);
              }
            }
          }
        });
      }
    } catch (error) {
      console.error('插件生成失败，使用简化版本:', error);
      state.trussData = Layout_getTrussData(trussType, span, height1, height2, numPanels);
    }
  }
  
  // 初始化类别配置
  initializeConfigsFromGeneratedStructure(state.trussData);
  
  initializeMemberParams(state.trussData.members.length);
  // populateMemberSelector() - 已移除，不再需要更新杆件选择器
  state.selectedMemberIndex = 0;
  
  // 更新编辑任务标签页中的杆件选择器
  const editMemberSelector = document.getElementById('editMemberSelector');
  if (editMemberSelector) {
    editMemberSelector.value = state.selectedMemberIndex;
  }
  
  // 更新原有杆件选择器
  const memberSelector = document.getElementById('memberSelector');
  if (memberSelector) {
    memberSelector.value = state.selectedMemberIndex;
  }
  
  // 更新类别列表
  updateCategoryList();
  updateEditCategoryList();
  
  // loadMemberParams() - 已移除，不再需要加载单个杆件参数
  rebuildModel();
  resetView();
  showMessage('模型已根据当前几何参数更新', 'success');
}

export function updateSelectedMember() {
  if (state.selectedMemberIndex === null) { showMessage('请先选择一个杆件', 'error'); return; }
  // saveCurrentParamsToStore() - 已移除，参数现在通过类别编辑对话框管理
  const params = state.memberParamsStore[state.selectedMemberIndex];
  const rotationRad = THREE.MathUtils.degToRad(params.rotationDeg);
  const shapeParams = { H: params.H, B: params.B, T: params.T, L: params.L, piercePointKey: params.piercePointKey, rotationRad };
  const customShape = ShapeFactory_createCLipShape(shapeParams);
  const member = state.trussData.members[state.selectedMemberIndex];
  const memberInfo = getMemberInfo(member, state.selectedMemberIndex);

  if (!memberInfo) {
    console.error('无法获取杆件信息:', member);
    showMessage('杆件数据无效', 'error');
    return;
  }

  const oldMesh = state.memberMeshes.children.find(mesh => mesh.userData.memberIndex === state.selectedMemberIndex);
  if (oldMesh) { state.memberMeshes.remove(oldMesh); if (oldMesh.geometry) oldMesh.geometry.dispose(); if (oldMesh.material) oldMesh.material.dispose(); }
  const memberMesh = Render_createMember(memberInfo.startNode, memberInfo.endNode, customShape, state.selectedMemberIndex, memberInfo.name, memberInfo.type, params.alignment);
  memberMesh.castShadow = true; memberMesh.receiveShadow = true;
  state.memberMeshes.add(memberMesh);
  state.memberMeshes.children.forEach(mesh => {
    const memberIdx = mesh.userData.memberIndex;
    const memberInfo = getMemberInfo(state.trussData.members[memberIdx], memberIdx);
    const memberType = memberInfo ? memberInfo.type : 'UNKNOWN';
    const color = colorForType(memberType, mesh.userData.memberIndex === state.selectedMemberIndex);
    mesh.material.color.setHex(color);
    mesh.castShadow = true; mesh.receiveShadow = true;
  });
  showMessage(`杆件 "${memberInfo.name}" 已更新`, 'success');
}

export function rebuildModel() {
  console.log('🔄 开始重建模型...');
  console.log('当前状态:', {
    hasScene: !!state.scene,
    hasTrussData: !!state.trussData,
    memberCount: state.trussData?.members?.length || 0,
    hasMemberMeshes: !!state.memberMeshes,
    nodeCount: state.trussData?.nodes?.length || 0
  });

  if (!state.trussData || !state.trussData.members) {
    console.error('❌ 没有桁架数据，无法重建模型');
    return;
  }

  // 调试：输出节点和杆件信息
  console.log('📋 节点信息:', state.trussData.nodes.map((node, i) => ({ index: i, id: node.id, position: node.position })));
  console.log('📋 杆件信息:', state.trussData.members.map((member, i) => ({ 
    index: i, 
    id: member.id, 
    startNodeId: member.startNodeId, 
    endNodeId: member.endNodeId,
    hasNodes: !!(member.startNodeId && member.endNodeId)
  })));

  state.scene.remove(state.memberMeshes);
  state.memberMeshes.children.forEach(mesh => { if (mesh.geometry) mesh.geometry.dispose(); if (mesh.material) mesh.material.dispose(); });
  state.memberMeshes.clear();
  state.memberMeshes = new THREE.Group();
  state.trussData.members.forEach((member, index) => {
    const params = state.memberParamsStore[index];
    const memberInfo = getMemberInfo(member, index);

    if (!memberInfo) {
      console.error(`跳过杆件 ${index}，数据无效:`, member);
      return;
    }

    // 验证节点数据
    if (!memberInfo.startNode || !memberInfo.endNode) {
      console.error(`杆件 ${index} 的节点数据无效:`, { startNode: memberInfo.startNode, endNode: memberInfo.endNode, member });
      return;
    }

    // 验证节点position是否为有效的坐标对象（支持直接带有x,y,z属性的对象或带有position属性的对象）
    let startPosition, endPosition;
    
    // 检查起点节点
    if (memberInfo.startNode.position) {
      // 带有position属性的对象
      startPosition = memberInfo.startNode.position;
      if (typeof startPosition.x !== 'number') {
        console.error(`起点节点position无效:`, startPosition);
        return;
      }
    } else {
      // 直接带有x,y,z属性的对象
      startPosition = memberInfo.startNode;
      if (typeof startPosition.x !== 'number') {
        console.error(`起点节点position无效:`, startPosition);
        return;
      }
    }
    
    // 检查终点节点
    if (memberInfo.endNode.position) {
      // 带有position属性的对象
      endPosition = memberInfo.endNode.position;
      if (typeof endPosition.x !== 'number') {
        console.error(`终点节点position无效:`, endPosition);
        return;
      }
    } else {
      // 直接带有x,y,z属性的对象
      endPosition = memberInfo.endNode;
      if (typeof endPosition.x !== 'number') {
        console.error(`终点节点position无效:`, endPosition);
        return;
      }
    }

    console.log(`创建杆件 ${index} (${memberInfo.name}, ${memberInfo.type}):`, {
      alignment: params.alignment,
      H: params.H,
      B: params.B,
      piercePointKey: params.piercePointKey,
      startPosition: startPosition,
      endPosition: endPosition
    });

    const rotationRad = THREE.MathUtils.degToRad(params.rotationDeg);
    const shapeParams = { H: params.H, B: params.B, T: params.T, L: params.L, piercePointKey: params.piercePointKey, rotationRad };
    
    // 验证shape参数
    if (!shapeParams || typeof shapeParams.H !== 'number' || isNaN(shapeParams.H) ||
        typeof shapeParams.B !== 'number' || isNaN(shapeParams.B) ||
        typeof shapeParams.T !== 'number' || isNaN(shapeParams.T)) {
      console.error(`杆件 ${index} 的shape参数无效:`, shapeParams);
      return;
    }
    
    const customShape = ShapeFactory_createCLipShape(shapeParams);
    
    if (!customShape) {
      console.error(`杆件 ${index} 的shape创建失败`);
      return;
    }
    
    const memberMesh = Render_createMember(memberInfo.startNode, memberInfo.endNode, customShape, index, memberInfo.name, memberInfo.type, params.alignment);
    
    if (!memberMesh) {
      console.error(`杆件 ${index} 的mesh创建失败`);
      return;
    }
    
    memberMesh.castShadow = true; 
    memberMesh.receiveShadow = true;
    state.memberMeshes.add(memberMesh);
  });
  state.scene.add(state.memberMeshes);
  
  const successfulMeshes = state.memberMeshes.children.filter(mesh => mesh && mesh.geometry);
  console.log(`✅ 模型重建完成，创建了 ${successfulMeshes.length} 个杆件网格 (总共尝试: ${state.trussData.members.length})`);
  
  // 强制渲染一帧
  if (state.renderer && state.scene && state.camera) {
    state.renderer.render(state.scene, state.camera);
    console.log('🖼️ 强制渲染一帧完成');
  }
  
  if (successfulMeshes.length === 0) {
    console.warn('⚠️ 没有成功创建任何杆件网格，请检查参数和几何体生成逻辑');
  }
}

export function updateModel() {
  // saveCurrentParamsToStore() - 已移除，参数现在通过类别编辑对话框管理
  rebuildModel();
}

// 辅助函数：兼容新旧数据格式获取杆件信息
function getMemberInfo(member, index) {
  if (member.nodes && Array.isArray(member.nodes)) {
    // 新格式：member.nodes 是节点索引数组
    const startIndex = member.nodes[0];
    const endIndex = member.nodes[1];
    
    const startNode = state.trussData.nodes[startIndex];
    const endNode = state.trussData.nodes[endIndex];
    
    if (!startNode || !endNode) {
      console.error(`杆件 ${index} 通过索引找不到节点:`, {
        startIndex,
        endIndex,
        startNode: !!startNode,
        endNode: !!endNode,
        availableNodes: state.trussData.nodes.length,
        nodeType: typeof startNode
      });
      return null;
    }
    
    return {
      startNode: startNode,
      endNode: endNode,
      name: member.name || `杆件${index}`,
      type: member.type || 'UNKNOWN'
    };
  } else if (member.startNodeId !== undefined && member.endNodeId !== undefined) {
    // 插件格式：使用 startNodeId 和 endNodeId
    // 支持两种情况：
    // 1. startNodeId 和 endNodeId 是节点索引（转换后的节点是 THREE.Vector3 对象）
    // 2. startNodeId 和 endNodeId 是节点 ID（节点带有 id 属性）
    
    let startNode, endNode;
    
    // 尝试将 startNodeId 和 endNodeId 作为索引处理
    const startIndex = Number(member.startNodeId);
    const endIndex = Number(member.endNodeId);
    
    if (!isNaN(startIndex) && !isNaN(endIndex)) {
      // 作为索引处理
      startNode = state.trussData.nodes[startIndex];
      endNode = state.trussData.nodes[endIndex];
      
      if (startNode && endNode) {
        return {
          startNode: startNode,
          endNode: endNode,
          name: member.name || `杆件${index}`,
          type: member.type || 'UNKNOWN'
        };
      }
    }
    
    // 如果作为索引处理失败，尝试作为 ID 处理
    startNode = state.trussData.nodes.find(node => node.id === member.startNodeId);
    endNode = state.trussData.nodes.find(node => node.id === member.endNodeId);
    
    if (startNode && endNode) {
      return {
        startNode: startNode,
        endNode: endNode,
        name: member.name || `杆件${index}`,
        type: member.type || 'UNKNOWN'
      };
    }
    
    console.error(`杆件 ${index} 通过 startNodeId 和 endNodeId 找不到节点:`, {
      startNodeId: member.startNodeId,
      endNodeId: member.endNodeId,
      startIndex: !isNaN(startIndex) ? startIndex : 'invalid',
      endIndex: !isNaN(endIndex) ? endIndex : 'invalid',
      availableNodes: state.trussData.nodes.length,
      nodeSample: state.trussData.nodes[0] ? typeof state.trussData.nodes[0] : 'empty'
    });
    return null;
  } else if (Array.isArray(member)) {
    // 旧格式：member 是 [startIndex, endIndex, name, type] 数组
    const startNode = state.trussData.nodes[member[0]];
    const endNode = state.trussData.nodes[member[1]];
    
    if (!startNode || !endNode) {
      console.error(`杆件 ${index} 通过索引找不到节点:`, {
        startIndex: member[0],
        endIndex: member[1],
        startNode: !!startNode,
        endNode: !!endNode,
        availableNodes: state.trussData.nodes.length
      });
      return null;
    }
    
    return {
      startNode: startNode,
      endNode: endNode,
      name: member[2] || `杆件${index}`,
      type: member[3] || 'UNKNOWN'
    };
  } else {
    console.error(`杆件 ${index} 数据格式无效:`, member);
    return null;
  }
}

export function resetView() {
  // 优先从编辑任务标签页获取结构类型
  const editTypeSel = document.getElementById('editStructureType');
  const genTypeSel = document.getElementById('genStructureType');
  const typeSel = editTypeSel || genTypeSel || document.getElementById('structureType');
  const type = typeSel ? typeSel.value : 'truss';
  
  if (type === 'wall') {
    // 优先从编辑任务标签页获取墙体参数
    const editWallWidth = document.getElementById('editWallWidth');
    const editWallHeight = document.getElementById('editWallHeight');
    
    let W = editWallWidth ? parseFloat(editWallWidth.value) : parseFloat(document.getElementById('wallWidth').value);
    let H = editWallHeight ? parseFloat(editWallHeight.value) : parseFloat(document.getElementById('wallHeight').value);
    
    state.camera.position.set(W * 0.5, H * 1.5, W * 1.5);
    if (state.controls) {
      state.controls.target.set(W * 0.5, H * 0.5, 0);
    }
  } else {
    // 优先从编辑任务标签页获取桁架参数
    const editSpan = document.getElementById('editSpan');
    const editHeight1 = document.getElementById('editHeight1');
    const editHeight2 = document.getElementById('editHeight2');

    let span = editSpan ? parseFloat(editSpan.value) : parseFloat(document.getElementById('span').value);
    let height1 = editHeight1 ? parseFloat(editHeight1.value) : parseFloat(document.getElementById('height1').value);
    let height2 = editHeight2 ? parseFloat(editHeight2.value) : parseFloat(document.getElementById('height2').value);

    const maxH = Math.max(height1, height2);
    state.camera.position.set(span * 0.5, maxH * 1.5, span * 1.5);
    if (state.controls) {
      state.controls.target.set(span * 0.5, maxH * 0.5, 0);
    }
  }
  if (state.controls) {
    state.controls.update();
  }
  showMessage('视图已重置', 'success');
}

export function exportModel() {
  // 获取当前结构类型
  const editStructureType = document.getElementById('editStructureType');
  const structureType = editStructureType ? editStructureType.value : 'truss';

  console.log('导出模型 - 当前结构类型:', structureType);

  let modelData;

  if (structureType === 'truss') {
    // 导出桁架参数
    const editTrussType = document.getElementById('editTrussType');
    const editSpan = document.getElementById('editSpan');
    const editHeight1 = document.getElementById('editHeight1');
    const editHeight2 = document.getElementById('editHeight2');
    const editNumPanels = document.getElementById('editNumPanels');

    const trussType = editTrussType ? editTrussType.value : 'warren';
    console.log('导出桁架类型检查:', {
      'editTrussType元素': !!editTrussType,
      'editTrussType值': editTrussType?.value,
      'trussType最终值': trussType,
      '选择框所有选项': Array.from(editTrussType?.options || []).map(opt => ({ value: opt.value, text: opt.text, selected: opt.selected }))
    });

    let span = editSpan ? parseFloat(editSpan.value) : parseFloat(document.getElementById('span').value);
    let height1 = editHeight1 ? parseFloat(editHeight1.value) : parseFloat(document.getElementById('height1').value);
    let height2 = editHeight2 ? parseFloat(editHeight2.value) : parseFloat(document.getElementById('height2').value);
    let numPanels = editNumPanels ? parseInt(editNumPanels.value) : parseInt(document.getElementById('numPanels').value);

    // 获取模板参数
    const templateName = document.getElementById('editTemplateName')?.value || '未命名桁架模板';
    const templateDescription = document.getElementById('editTemplateDescription')?.value || '桁架实例文件';

    modelData = {
      name: templateName,
      description: templateDescription,
      structureType: 'truss',
      type: trussType,
      trussType: trussType, // 兼容性
      version: '1.0',
      createdDate: new Date().toISOString(),
      parameters: {
        span: span,
        height1: height1,
        height2: height2,
        numPanels: numPanels,
        trussType: trussType
      }
    };
  } else if (structureType === 'wall') {
    // 导出墙体参数
    const editWallWidth = document.getElementById('editWallWidth');
    const editWallHeight = document.getElementById('editWallHeight');
    const editStudSpacing = document.getElementById('editStudSpacing');
    const editOpeningStudSpacing = document.getElementById('editOpeningStudSpacing');
    const editOpeningsJson = document.getElementById('editOpeningsJson');

    let wallWidth = editWallWidth ? parseFloat(editWallWidth.value) : 6000;
    let wallHeight = editWallHeight ? parseFloat(editWallHeight.value) : 3000;
    let studSpacing = editStudSpacing ? parseFloat(editStudSpacing.value) : 406;
    let openingStudSpacing = editOpeningStudSpacing ? parseFloat(editOpeningStudSpacing.value) : 300;
    let openings = editOpeningsJson ? JSON.parse(editOpeningsJson.value || '[]') : [];

    // 获取模板参数
    const templateName = document.getElementById('editTemplateName')?.value || '未命名墙体模板';
    const templateDescription = document.getElementById('editTemplateDescription')?.value || '墙体实例文件';

    modelData = {
      name: templateName,
      description: templateDescription,
      structureType: 'wall',
      type: 'wall_frame',
      version: '1.0',
      createdDate: new Date().toISOString(),
      parameters: {
        wallWidth: wallWidth,
        wallHeight: wallHeight,
        studSpacing: studSpacing,
        openingStudSpacing: openingStudSpacing,
        openings: openings
      }
    };
  } else {
    console.error('未知的结构类型:', structureType);
    return;
  }

  // 添加公共数据
  const currentState = getState();
  modelData.members = currentState.memberParamsStore.map((params, index) => ({
    index,
    name: currentState.trussData.members[index][2],
    category: currentState.memberCategories[index],
    ...params
  }));
  modelData.categories = currentState.categoryConfigs; // 添加类别配置信息
  modelData.timestamp = new Date().toISOString();

  console.log('导出的模型数据:', modelData);
  console.log('导出的桁架类型:', modelData.type, '(在parameters中:', modelData.parameters?.trussType, ')');

  const dataStr = JSON.stringify(modelData, null, 2);
  const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
  const exportFileDefaultName = `${modelData.name}-instance.json`;
  const linkElement = document.createElement('a');
  linkElement.setAttribute('href', dataUri);
  linkElement.setAttribute('download', exportFileDefaultName);
  linkElement.click();
  showMessage('实例文件导出成功', 'success');
}

// 显示消息
export function showMessage(message, type = 'info') {
  // 创建消息元素
  const messageEl = document.createElement('div');
  messageEl.className = `alert alert-${type === 'success' ? 'success' : type === 'error' ? 'danger' : 'info'}`;
  messageEl.textContent = message;
  messageEl.style.position = 'fixed';
  messageEl.style.top = '20px';
  messageEl.style.right = '20px';
  messageEl.style.zIndex = '9999';
  messageEl.style.padding = '10px 15px';
  messageEl.style.borderRadius = '4px';
  messageEl.style.boxShadow = '0 4px 8px rgba(0,0,0,0.1)';
  messageEl.style.maxWidth = '300px';
  
  // 添加到页面
  document.body.appendChild(messageEl);
  
  // 3秒后自动移除
  setTimeout(() => {
    if (messageEl.parentNode) {
      messageEl.parentNode.removeChild(messageEl);
    }
  }, 3000);
}

export function onCanvasClick(event) {
  const container = document.getElementById('container');
  const rect = container.getBoundingClientRect();
  const mouse = new THREE.Vector2();
  mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(mouse, state.camera);
  const intersects = raycaster.intersectObjects(state.memberMeshes.children);
  if (intersects.length > 0) {
    const clickedMesh = intersects[0].object;
    const memberIndex = clickedMesh.userData.memberIndex;
    state.selectedMemberIndex = memberIndex;
    
    // 更新编辑任务标签页中的杆件选择器
    const editMemberSelector = document.getElementById('editMemberSelector');
    if (editMemberSelector) {
      editMemberSelector.value = memberIndex;
    }
    
    // 更新原有杆件选择器
    const memberSelector = document.getElementById('memberSelector');
    if (memberSelector) {
      memberSelector.value = memberIndex;
    }
    
    // loadMemberParams() - 已移除，不再需要加载单个杆件参数
  }
}

export function onWindowResize() {
  // 修复：检查容器元素是否存在
  const container = document.getElementById('container');
  if (!container) {
    console.warn('容器元素不存在，跳过窗口大小调整');
    return;
  }
  
  const aspect = container.clientWidth / container.clientHeight;
  state.camera.aspect = aspect;
  state.camera.updateProjectionMatrix();
  state.renderer.setSize(container.clientWidth, container.clientHeight);
}

export function clearScene(panelType) {
  console.log('清空场景，面板类型:', panelType);
  
  try {
    // 从场景中移除所有杆件网格
    if (state.memberMeshes) {
      state.scene.remove(state.memberMeshes);
      
      // 释放几何体和材质资源
      state.memberMeshes.children.forEach(mesh => {
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach(mat => mat.dispose());
          } else {
            mesh.material.dispose();
          }
        }
      });
      
      // 清空组
      state.memberMeshes.clear();
    }
    
    // 重置状态
    state.trussData = null;
    state.memberParamsStore = [];
    state.memberCategories = [];
    state.selectedMemberIndex = null;
    
    // 清空杆件选择器
    const selectors = ['editMemberSelector', 'memberSelector'];
    selectors.forEach(selectorId => {
      const selector = document.getElementById(selectorId);
      if (selector) {
        selector.innerHTML = '';
      }
    });
    
    // 显示成功消息
    const statusMessage = document.getElementById(panelType === 'edit' ? 'editStatusMessage' : 'generateStatusMessage');
    if (statusMessage) {
      statusMessage.textContent = '场景已清空！';
      statusMessage.className = 'status-message success';
    }
    
    console.log('场景清空成功');
    
  } catch (error) {
    console.error('清空场景时出错:', error);
    const statusMessage = document.getElementById(panelType === 'edit' ? 'editStatusMessage' : 'generateStatusMessage');
    if (statusMessage) {
      statusMessage.textContent = '清空场景失败，请查看控制台获取详细信息';
      statusMessage.className = 'status-message error';
    }
  }
}

export function animate() {
  requestAnimationFrame(animate);
  if (state.controls) {
    state.controls.update();
  }
  state.renderer.render(state.scene, state.camera);
}

export async function initStructure() {
  try {
    // 初始化插件管理器
    if (!pluginInitializer) {
      console.log('正在初始化插件管理器...');
      const { PluginInitializer } = await import('../core/PluginInitializer.js');
      pluginInitializer = new PluginInitializer();
      pluginManager = await pluginInitializer.initializePlugins();
      console.log('✅ 插件管理器初始化成功');
    }

    // 优先从编辑任务标签页获取结构类型
    const editStructureType = document.getElementById('editStructureType');
    const genTypeSel = document.getElementById('genStructureType');
    const type = editStructureType ? editStructureType.value : 
               genTypeSel ? genTypeSel.value : 
               document.getElementById('structureType').value;
  
  const trussPanel = document.getElementById('trussPanel');
  const wallFramePanel = document.getElementById('wallFramePanel');
  const editTrussPanel = document.getElementById('editTrussPanel');
  const editWallFramePanel = document.getElementById('editWallFramePanel');
  
  // 更新编辑任务面板显示状态
  if (editTrussPanel && editWallFramePanel) {
    if (type === 'truss') {
      editTrussPanel.style.display = 'block';
      editWallFramePanel.style.display = 'none';
    } else {
      editTrussPanel.style.display = 'none';
      editWallFramePanel.style.display = 'block';
    }
  }
  
  // 更新原有面板显示状态
  if (trussPanel && wallFramePanel) {
    if (type === 'truss') {
      trussPanel.style.display = 'block';
      wallFramePanel.style.display = 'none';
    } else {
      trussPanel.style.display = 'none';
      wallFramePanel.style.display = 'block';
    }
  }
  
  initializeDefaultCategories();
  updateCategoryList();
  updateEditCategoryList();
  resetView();

  } catch (error) {
    console.error('initStructure 初始化失败:', error);
    // 继续执行，不中断整个初始化流程
  }
}

export function initTruss() {
  // 优先从编辑任务标签页获取桁架参数
  const editSpan = document.getElementById('editSpan');
  const editHeight1 = document.getElementById('editHeight1');
  const editHeight2 = document.getElementById('editHeight2');
  const editNumPanels = document.getElementById('editNumPanels');
  const editTrussType = document.getElementById('editTrussType');
  
  const span = editSpan ? parseFloat(editSpan.value) : parseFloat(document.getElementById('span').value);
  const height1 = editHeight1 ? parseFloat(editHeight1.value) : parseFloat(document.getElementById('height1').value);
  const height2 = editHeight2 ? parseFloat(editHeight2.value) : parseFloat(document.getElementById('height2').value);
  const numPanels = editNumPanels ? parseInt(editNumPanels.value) : parseInt(document.getElementById('numPanels').value);
  const trussType = editTrussType ? editTrussType.value : document.getElementById('trussType').value;
  
  updateHeightInputs(trussType);
  state.trussData = Layout_getTrussData(trussType, span, height1, height2, numPanels);
  
  // 初始化类别配置
  initializeConfigsFromGeneratedStructure(state.trussData);
  
  initializeMemberParams(state.trussData.members.length);
  // populateMemberSelector() - 已移除，不再需要更新杆件选择器
  state.selectedMemberIndex = 0;
  
  // 更新编辑任务标签页中的杆件选择器
  const editMemberSelector = document.getElementById('editMemberSelector');
  if (editMemberSelector) {
    editMemberSelector.value = state.selectedMemberIndex;
  }
  
  // 更新原有杆件选择器
  const memberSelector = document.getElementById('memberSelector');
  if (memberSelector) {
    memberSelector.value = state.selectedMemberIndex;
  }
  
  // 更新类别列表
  updateCategoryList();
  updateEditCategoryList();
  
  // loadMemberParams() - 已移除，不再需要加载单个杆件参数
  updateModel();
}

export function initWall() {
  // 优先从编辑任务标签页获取墙框架参数
  const editWallWidth = document.getElementById('editWallWidth');
  const editWallHeight = document.getElementById('editWallHeight');
  const editStudSpacing = document.getElementById('editStudSpacing');
  const editOpeningStudSpacing = document.getElementById('editOpeningStudSpacing');
  const editOpeningsJson = document.getElementById('editOpeningsJson');
  
  const width = editWallWidth ? parseFloat(editWallWidth.value) : parseFloat(document.getElementById('wallWidth').value);
  const height = editWallHeight ? parseFloat(editWallHeight.value) : parseFloat(document.getElementById('wallHeight').value);
  const studSpacing = editStudSpacing ? parseFloat(editStudSpacing.value) : parseFloat(document.getElementById('studSpacing').value);
  const openingStudSpacing = editOpeningStudSpacing ? parseFloat(editOpeningStudSpacing.value) : parseFloat(document.getElementById('openingStudSpacing').value);
  
  let openings = [];
  try { 
    openings = editOpeningsJson ? JSON.parse(editOpeningsJson.value) : JSON.parse(document.getElementById('openingsJson').value); 
  } catch(e) { 
    openings = []; 
  }
  
  state.trussData = Layout_getWallData(width, height, studSpacing, openingStudSpacing, openings);
  
  // 初始化类别配置
  initializeConfigsFromGeneratedStructure(state.trussData);
  
  initializeMemberParams(state.trussData.members.length);
  // populateMemberSelector() - 已移除，不再需要更新杆件选择器
  state.selectedMemberIndex = 0;
  
  // 更新编辑任务标签页中的杆件选择器
  const editMemberSelector = document.getElementById('editMemberSelector');
  if (editMemberSelector) {
    editMemberSelector.value = state.selectedMemberIndex;
  }
  
  // 更新原有杆件选择器
  const memberSelector = document.getElementById('memberSelector');
  if (memberSelector) {
    memberSelector.value = state.selectedMemberIndex;
  }
  
  // 更新类别列表
  updateCategoryList();
  updateEditCategoryList();
  
  // loadMemberParams() - 已移除，不再需要加载单个杆件参数
  updateModel();
}

export function init() {
  console.log('开始 Three.js 初始化...');
  // 简化容器检查逻辑，优先使用 container，兼容旧版本
  let container = document.getElementById('container');
  if (!container) {
    // 尝试使用新的 container id
    container = document.getElementById('visualizationContainer');
    if (!container) {
      throw new Error('未找到容器元素 (container 或 visualizationContainer)');
    }
  }

  console.log('使用容器:', {
    id: container.id,
    clientWidth: container.clientWidth,
    clientHeight: container.clientHeight
  });

  populatePierceSelector();
  console.log('创建 Three.js 场景...');
  state.scene = new THREE.Scene();
  state.scene.background = new THREE.Color(0xf0f0f0);
  state.scene.fog = new THREE.Fog(0xf0f0f0, 1000, 500000);

  const aspect = container.clientWidth / container.clientHeight;
  console.log('相机宽高比:', aspect);

  state.camera = new THREE.PerspectiveCamera(50, aspect, 0.1, 1000000);
  state.renderer = new THREE.WebGLRenderer({ antialias: true });
  state.renderer.setSize(container.clientWidth, container.clientHeight);
  state.renderer.shadowMap.enabled = true;
  state.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  state.renderer.outputEncoding = THREE.sRGBEncoding;
  state.renderer.toneMapping = THREE.ACESFilmicToneMapping;
  state.renderer.toneMappingExposure = 1.0;

  console.log('渲染器创建完成，添加到容器...');
  container.appendChild(state.renderer.domElement);
  console.log('渲染器已添加到容器');

  // 添加灯光和辅助对象
  const ambientLight = new THREE.AmbientLight(0x404040, 0.5);
  state.scene.add(ambientLight);
  const directionalLight = new THREE.DirectionalLight(0xffffff, 1.0);
  directionalLight.position.set(100000, 200000, 100000);
  directionalLight.castShadow = true;
  directionalLight.shadow.mapSize.width = 2048;
  directionalLight.shadow.mapSize.height = 2048;
  directionalLight.shadow.camera.near = 0.5;
  directionalLight.shadow.camera.far = 500000;
  directionalLight.shadow.camera.left = -200000;
  directionalLight.shadow.camera.right = 200000;
  directionalLight.shadow.camera.top = 200000;
  directionalLight.shadow.camera.bottom = -200000;
  state.scene.add(directionalLight);
  const sideLight = new THREE.DirectionalLight(0xddeeff, 0.5);
  sideLight.position.set(-100000, 100000, -100000);
  state.scene.add(sideLight);
  const topLight = new THREE.DirectionalLight(0xffffff, 0.3);
  topLight.position.set(0, 300000, 0);
  state.scene.add(topLight);
  const gridHelper = new THREE.GridHelper(200000, 50, 0x888888, 0xcccccc);
  state.scene.add(gridHelper);
  const axesHelper = new THREE.AxesHelper(50000);
  axesHelper.material.linewidth = 2;
  state.scene.add(axesHelper);
  const planeGeometry = new THREE.PlaneGeometry(200000, 200000);
  const planeMaterial = new THREE.MeshStandardMaterial({ color: 0xe0e0e0, roughness: 0.8, metalness: 0.2, transparent: true, opacity: 0.5, side: THREE.DoubleSide });
  const plane = new THREE.Mesh(planeGeometry, planeMaterial);
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = -1000;
  plane.receiveShadow = true;
  state.scene.add(plane);

  // 动态导入并创建 OrbitControls
  createOrbitControls();
}

/**
 * 创建 OrbitControls
 */
async function createOrbitControls() {
  try {
    // 动态导入 OrbitControls
    const module = await import('three/addons/controls/OrbitControls.js');
    OrbitControls = module.OrbitControls;
    
    console.log('创建 OrbitControls...');
    state.controls = new OrbitControls(state.camera, state.renderer.domElement);
    state.controls.enableDamping = false;
    state.controls.dampingFactor = 0.05;
    console.log('OrbitControls 创建成功');
    
    // 添加事件监听
    console.log('添加事件监听...');
    state.renderer.domElement.addEventListener('click', onCanvasClick, false);
    window.addEventListener('resize', onWindowResize, false);
    
    // 更新系统状态
    console.log('更新系统状态...');
    const systemStatusEl = document.getElementById('systemStatus');
    if (systemStatusEl) {
      systemStatusEl.textContent = '系统就绪';
      systemStatusEl.className = 'status-value success';
    }
    
    console.log('Three.js 初始化完成');
    
    // 异步初始化其他组件
    initializeDefaultCategories();
    initStructure();
    resetView();
    animate();
  } catch (error) {
    console.error('OrbitControls 导入失败:', error);
    console.warn('使用简单相机控制');
    state.controls = null;
    setupSimpleCameraControls();
  }
}

/**
 * 设置简单相机控制（备用方案）
 */
function setupSimpleCameraControls() {
  let isDragging = false;
  let previousMousePosition = { x: 0, y: 0 };

  state.renderer.domElement.addEventListener('mousedown', () => {
    isDragging = true;
  });

  state.renderer.domElement.addEventListener('mousemove', (e) => {
    if (isDragging) {
      const deltaMove = {
        x: e.offsetX - previousMousePosition.x,
        y: e.offsetY - previousMousePosition.y
      };

      const deltaRotationQuaternion = new THREE.Quaternion()
        .setFromEuler(new THREE.Euler(
          deltaMove.y * 0.01,
          deltaMove.x * 0.01,
          0,
          'XYZ'
        ));

      state.camera.quaternion.multiplyQuaternions(deltaRotationQuaternion, state.camera.quaternion);
    }

    previousMousePosition = { x: e.offsetX, y: e.offsetY };
  });

  state.renderer.domElement.addEventListener('mouseup', () => {
    isDragging = false;
  });

  // 鼠标滚轮缩放
  state.renderer.domElement.addEventListener('wheel', (e) => {
    const scale = e.deltaY > 0 ? 1.1 : 0.9;
    state.camera.position.multiplyScalar(scale);
  });

  console.log('✅ 简单相机控制设置完成');

  // 添加事件监听
  console.log('添加事件监听...');
  state.renderer.domElement.addEventListener('click', onCanvasClick, false);
  window.addEventListener('resize', onWindowResize, false);

  // 更新系统状态
  console.log('更新系统状态...');
  const systemStatusEl = document.getElementById('systemStatus');
  if (systemStatusEl) {
    systemStatusEl.textContent = '系统就绪';
    systemStatusEl.className = 'status-value success';
  }

  console.log('Three.js 初始化完成');
  
  // 异步初始化其他组件
  initializeDefaultCategories();
  initStructure();
  resetView();
  animate();
}

// 兼容旧版本的初始化函数
function initLegacy() {
  console.log('使用兼容模式初始化...');
  const container = document.getElementById('container');

  if (!container) {
    throw new Error('找不到 container 元素');
  }

  populatePierceSelector();
  state.scene = new THREE.Scene();
  state.scene.background = new THREE.Color(0xf0f0f0);
  state.scene.fog = new THREE.Fog(0xf0f0f0, 1000, 500000);
  const aspect = container.clientWidth / container.clientHeight;
  state.camera = new THREE.PerspectiveCamera(50, aspect, 0.1, 1000000);
  state.renderer = new THREE.WebGLRenderer({ antialias: true });
  state.renderer.setSize(container.clientWidth, container.clientHeight);
  state.renderer.shadowMap.enabled = true;
  state.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  state.renderer.outputEncoding = THREE.sRGBEncoding;
  state.renderer.toneMapping = THREE.ACESFilmicToneMapping;
  state.renderer.toneMappingExposure = 1.0;
  container.appendChild(state.renderer.domElement);

  // 复制相同的灯光和设置代码
  const ambientLight = new THREE.AmbientLight(0x404040, 0.5);
  state.scene.add(ambientLight);
  const directionalLight = new THREE.DirectionalLight(0xffffff, 1.0);
  directionalLight.position.set(100000, 200000, 100000);
  directionalLight.castShadow = true;
  directionalLight.shadow.mapSize.width = 2048;
  directionalLight.shadow.mapSize.height = 2048;
  directionalLight.shadow.camera.near = 0.5;
  directionalLight.shadow.camera.far = 500000;
  directionalLight.shadow.camera.left = -200000;
  directionalLight.shadow.camera.right = 200000;
  directionalLight.shadow.camera.top = 200000;
  directionalLight.shadow.camera.bottom = -200000;
  state.scene.add(directionalLight);
  const sideLight = new THREE.DirectionalLight(0xddeeff, 0.5);
  sideLight.position.set(-100000, 100000, -100000);
  state.scene.add(sideLight);
  const topLight = new THREE.DirectionalLight(0xffffff, 0.3);
  topLight.position.set(0, 300000, 0);
  state.scene.add(topLight);
  const gridHelper = new THREE.GridHelper(200000, 50, 0x888888, 0xcccccc);
  state.scene.add(gridHelper);
  const axesHelper = new THREE.AxesHelper(50000);
  axesHelper.material.linewidth = 2;
  state.scene.add(axesHelper);
  const planeGeometry = new THREE.PlaneGeometry(200000, 200000);
  const planeMaterial = new THREE.MeshStandardMaterial({ color: 0xe0e0e0, roughness: 0.8, metalness: 0.2, transparent: true, opacity: 0.5, side: THREE.DoubleSide });
  const plane = new THREE.Mesh(planeGeometry, planeMaterial);
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = -1000;
  plane.receiveShadow = true;
  state.scene.add(plane);

  if (OrbitControls) {
    state.controls = new OrbitControls(state.camera, state.renderer.domElement);
    state.controls.enableDamping = true;
    state.controls.dampingFactor = 0.05;
  } else {
    console.warn('OrbitControls not available, using basic camera setup');
    state.controls = null;
  }
  state.renderer.domElement.addEventListener('click', onCanvasClick, false);
  window.addEventListener('resize', onWindowResize, false);
  initializeDefaultCategories();
  initStructure();
  resetView();
  animate();
}

export async function generateStructureFromEditPanel(overrideParams = null) {
  console.log('按钮点击事件触发! 生成结构函数开始执行...');

  try {
    // 获取当前编辑参数
    const editParams = await getCurrentEditParameters();

    // 如果有覆盖参数，合并到当前参数中
    if (overrideParams) {
      console.log('使用覆盖参数:', overrideParams);
      console.log('合并前 editParams.member_configs:', editParams.member_configs);
      // 合并参数，覆盖参数优先
      Object.assign(editParams, overrideParams);
      console.log('合并后 editParams.member_configs:', editParams.member_configs);
      console.log('即将传递给桁架生成的 member_configs:', editParams.member_configs);
    }

    if (!editParams) {
      console.error('无法获取有效编辑参数');
      alert('请确保所有参数已正确填写且为有效数值');
      return;
    }

    console.log('获取到编辑参数:', editParams);

    // 确保配置系统使用正确的结构类型
    if (state.currentStructureType !== editParams.structureType) {
      console.log(`切换配置系统从 ${state.currentStructureType} 到 ${editParams.structureType}`);
    }
    
    // 确保类别配置已初始化
    console.log('初始化类别配置...');
    await initializeDefaultCategories();
    console.log('类别配置初始化完成，可用类别数量:', Object.keys(state.categoryConfigs).length);
    
    // 生成结构数据
    let structureData;

    if (editParams.structureType === 'truss') {
      console.log('生成桁架结构...');
      console.log('桁架参数:', {
        trussType: editParams.trussType,
        span: editParams.span,
        height1: editParams.height1,
        height2: editParams.height2,
        numPanels: editParams.numPanels
      });

      structureData = await Layout_getTrussData(
        editParams.trussType,
        editParams.span,
        editParams.height1,
        editParams.height2,
        editParams.numPanels,
        'warren',  // typeStrategy
        'standard', // connectionStrategy
        editParams.member_configs // 传递杆件配置覆盖
      );

      console.log('桁架生成结果:', structureData);
    } else {
      console.log('生成墙体结构...');

      // 确保openings是有效数组
      const openings = editParams.openings || [];
      console.log('墙体参数:', {
        wallWidth: editParams.wallWidth,
        wallHeight: editParams.wallHeight,
        studSpacing: editParams.studSpacing,
        openingStudSpacing: editParams.openingStudSpacing,
        openings: openings
      });

      structureData = await Layout_getWallData(
        editParams.wallWidth,
        editParams.wallHeight,
        editParams.studSpacing,
        editParams.openingStudSpacing,
        openings,
        editParams.member_configs // 传递杆件配置覆盖
      );
    }
    
    if (!structureData || !structureData.members || structureData.members.length === 0) {
      console.error('生成的结构数据无效');
      alert('结构生成失败，请检查参数');
      return;
    }
    
    console.log('结构数据生成成功，节点数:', structureData.nodes.length, '杆件数:', structureData.members.length);

    // 更新状态
    state.trussData = structureData;

    // 根据实际生成的杆件类型初始化配置
    console.log('根据结构数据初始化杆件类型配置...');
    initializeConfigsFromGeneratedStructure(structureData);
    
    // 初始化杆件参数
    console.log('初始化杆件参数...');
    initializeMemberParams(state.trussData.members.length);
    
    // 更新杆件选择器
    console.log('更新杆件选择器...');
    // populateMemberSelector() - 已移除，不再需要更新杆件选择器
    state.selectedMemberIndex = 0;
    
    // 更新编辑任务标签页中的杆件选择器
    const editMemberSelector = document.getElementById('editMemberSelector');
    if (editMemberSelector) {
      editMemberSelector.value = state.selectedMemberIndex;
    }
    
    // 更新原有杆件选择器
    const memberSelector = document.getElementById('memberSelector');
    if (memberSelector) {
      memberSelector.value = state.selectedMemberIndex;
    }
    
    // 加载杆件参数
    console.log('加载杆件参数...');
    // loadMemberParams() - 已移除，不再需要加载单个杆件参数
    
    // 更新类别列表
    console.log('更新类别列表...');
    updateCategoryList();
    updateEditCategoryList();
    
    // 更新3D模型
    console.log('更新3D模型...');
    updateModel();
    
    // 显示成功消息
    console.log('结构生成成功！');
    showMessage('结构生成成功！', 'success');
    
  } catch (error) {
    console.error('生成结构时出错:', error);
    alert('生成结构时出错，请查看控制台获取详细信息');
  }
}

export function getState() { return state; }