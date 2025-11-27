import { configLoader } from './configLoader.js';

/**
 * 兼容性函数：从配置加载器获取默认类别
 * @param {string} structureType - 结构类型 ('truss' 或 'wall')
 * @returns {Object} 默认类别配置
 */
export async function getDefaultCategories(structureType = 'truss') {
  // 等待配置加载完成
  await configLoader.waitForLoad();

  // 设置当前结构类型
  configLoader.setStructureType(structureType);

  // 获取杆件类型配置
  const memberTypes = configLoader.getMemberTypes();
  const categories = {};

  // 转换为新格式兼容旧代码
  for (const [typeKey, typeConfig] of Object.entries(memberTypes)) {
    const profile = typeConfig.default_profile;

    // 根据截面类型提取参数
    let params = {};
    if (profile.kind === 'C') {
      params = {
        H: profile.params.web_depth,
        B: profile.params.flange_width,
        T: profile.params.thickness,
        L: profile.params.lip_width || 0
      };
    } else if (profile.kind === 'U') {
      params = {
        H: profile.params.web_depth,
        B: profile.params.flange_width,
        T: profile.params.thickness,
        L: 0
      };
    } else if (profile.kind === 'RECT') {
      params = {
        H: profile.params.depth,
        B: profile.params.width,
        T: profile.params.thickness,
        L: 0
      };
    }

    // 获取默认连接规则
    const defaultRule = configLoader.getDefaultConnectionRule(typeKey);
    const ruleConfig = defaultRule ? configLoader.getConnectionRule(defaultRule) : null;

    categories[typeKey] = {
      name: typeConfig.name,
      ...params,
      piercePointKey: ruleConfig?.start_anchor || 'axis_center',
      rotationDeg: ruleConfig?.rotation_deg || 0,
      alignment: ruleConfig?.alignment || 'center',
      connectionRule: defaultRule || 'center_to_center',
      material: typeConfig.default_material || 'S280'
    };
  }

  return categories;
}

/**
 * 兼容性：获取桁架默认类别
 * @returns {Promise<Object>} 桁架类别配置
 */
export async function getTrussCategories() {
  return await getDefaultCategories('truss');
}

/**
 * 兼容性：获取墙架默认类别
 * @returns {Promise<Object>} 墙架类别配置
 */
export async function getWallCategories() {
  return await getDefaultCategories('wall');
}

// 为了向后兼容，保留同步版本（但会返回空对象）
// 建议使用异步版本 getDefaultCategories()
export const DEFAULT_CATEGORIES = {};
export const DEFAULT_WALL_CATEGORIES = {};

/**
 * 获取杆件类型配置（新版本推荐使用）
 * @param {string} structureType - 结构类型
 * @returns {Object} 杆件类型配置
 */
export async function getMemberTypeConfigs(structureType = 'truss') {
  await configLoader.waitForLoad();
  configLoader.setStructureType(structureType);
  return configLoader.getMemberTypes();
}

/**
 * 获取连接规则配置
 * @returns {Object} 连接规则配置
 */
export async function getConnectionRuleConfigs() {
  await configLoader.waitForLoad();
  return configLoader.getConnectionRules();
}

/**
 * 获取策略配置
 * @param {string} structureType - 结构类型
 * @returns {Object} 策略配置
 */
export async function getStrategyConfigs(structureType = 'truss') {
  await configLoader.waitForLoad();
  configLoader.setStructureType(structureType);
  return {
    type_strategies: configLoader.getTypeStrategies(),
    connection_strategies: configLoader.getConnectionStrategies()
  };
}