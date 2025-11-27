/**
 * 配置文件加载器
 * 统一管理杆件类型、连接规则、策略等配置文件的加载
 */

class ConfigLoader {
  constructor() {
    this.memberTypes = null;
    this.connectionRules = null;
    this.strategies = null;
    this.currentStructureType = 'truss';
    this.loadPromise = this.initializeConfigs();
  }

  /**
   * 初始化所有配置文件
   */
  async initializeConfigs() {
    try {
      const [memberTypes, connectionRules, strategies] = await Promise.all([
        this.loadConfig('/config/member_types.json'),
        this.loadConfig('/config/connection_rules.json'),
        this.loadConfig('/config/strategies.json')
      ]);

      this.memberTypes = memberTypes;
      this.connectionRules = connectionRules;
      this.strategies = strategies;

      console.log('Configuration loaded successfully:', {
        memberTypesCount: Object.keys(memberTypes.member_types || {}).length,
        connectionRulesCount: Object.keys(connectionRules.connection_rules || {}).length,
        strategiesCount: Object.keys(strategies.type_strategies || {}).length
      });
      return true;
    } catch (error) {
      console.error('Failed to load configurations:', error);
      // 使用默认配置作为备选
      this.loadDefaultConfigs();
      return false;
    }
  }

  /**
   * 加载默认配置（备选方案）
   */
  loadDefaultConfigs() {
    this.memberTypes = {
      member_types: {
        truss_types: {
          TOP_CHORD: {
            name: '上弦杆',
            default_profile: { kind: 'RECT', params: { depth: 200, width: 100, thickness: 3.0 } },
            default_material: 'S280',
            default_connection_rule: 'center_to_center',
            available_anchors: ['axis_center']
          },
          BOTTOM_CHORD: {
            name: '下弦杆',
            default_profile: { kind: 'RECT', params: { depth: 200, width: 100, thickness: 3.0 } },
            default_material: 'S280',
            default_connection_rule: 'center_to_center',
            available_anchors: ['axis_center']
          },
          WEB_DIAGONAL: {
            name: '斜腹杆',
            default_profile: { kind: 'C', params: { web_depth: 150, flange_width: 50, thickness: 2.5, lip_width: 15 } },
            default_material: 'S280',
            default_connection_rule: 'center_to_center',
            available_anchors: ['axis_center']
          }
        },
        wall_types: {
          BOTTOM_TRACK: {
            name: '底部导梁',
            default_profile: { kind: 'U', params: { web_depth: 89, flange_width: 41, thickness: 1.09 } },
            default_material: 'S280',
            default_connection_rule: 'stud_to_track',
            available_anchors: ['web_back_center']
          },
          TOP_TRACK: {
            name: '顶部导梁',
            default_profile: { kind: 'U', params: { web_depth: 89, flange_width: 41, thickness: 1.09 } },
            default_material: 'S280',
            default_connection_rule: 'stud_to_track',
            available_anchors: ['web_back_center']
          },
          FIELD_STUD: {
            name: '立柱',
            default_profile: { kind: 'C', params: { web_depth: 89, flange_width: 41, thickness: 0.9, lip_width: 12 } },
            default_material: 'S280',
            default_connection_rule: 'stud_to_track',
            available_anchors: ['web_center']
          }
        }
      }
    };

    this.connectionRules = {
      connection_rules: {
        center_to_center: {
          name: '中心对齐连接',
          start_anchor: 'axis_center',
          end_anchor: 'axis_center',
          alignment: 'center',
          applicable_types: ['all']
        },
        stud_to_track: {
          name: '立柱-导梁连接',
          start_anchor: 'web_center',
          end_anchor: 'web_back_center',
          alignment: 'center',
          applicable_types: ['C', 'U']
        }
      }
    };

    this.strategies = {
      type_strategies: {
        truss: {
          warren: {
            name: '标准沃伦桁架',
            chord_type: 'BOTTOM_CHORD',
            top_chord_type: 'TOP_CHORD',
            web_type: 'WEB_DIAGONAL'
          },
          pratt: {
            name: '普拉特桁架',
            chord_type: 'BOTTOM_CHORD',
            top_chord_type: 'TOP_CHORD',
            web_vertical_type: 'WEB_DIAGONAL',
            web_diagonal_type: 'WEB_DIAGONAL'
          }
        },
        wall: {
          standard_frame: {
            name: '标准墙架',
            bottom_track: 'BOTTOM_TRACK',
            top_track: 'TOP_TRACK',
            field_stud: 'FIELD_STUD'
          }
        }
      },
      connection_strategies: {
        truss: {
          standard: {
            chord_connection: 'center_to_center',
            web_connection: 'center_to_center'
          }
        },
        wall: {
          standard_cfs: {
            stud_track_connection: 'stud_to_track',
            header_connection: 'center_to_center'
          }
        }
      }
    };

    console.log('Default configurations loaded');
  }

  /**
   * 加载配置文件
   * @param {string} path - 配置文件路径
   * @returns {Promise<Object>} 配置对象
   */
  async loadConfig(path) {
    const response = await fetch(path);
    if (!response.ok) {
      throw new Error(`Failed to load ${path}: ${response.status}`);
    }
    return await response.json();
  }

  /**
   * 等待配置加载完成
   * @returns {Promise<boolean>} 加载是否成功
   */
  async waitForLoad() {
    return this.loadPromise;
  }

  /**
   * 设置当前结构类型
   * @param {string} structureType - 结构类型 ('truss' 或 'wall')
   */
  setStructureType(structureType) {
    if (['truss', 'wall'].includes(structureType)) {
      this.currentStructureType = structureType;
    } else {
      throw new Error(`Invalid structure type: ${structureType}`);
    }
  }

  /**
   * 获取当前结构类型的所有杆件类型
   * @returns {Object} 杆件类型配置
   */
  getMemberTypes() {
    return this.memberTypes?.member_types?.[`${this.currentStructureType}_types`] || {};
  }

  /**
   * 获取特定杆件类型的配置
   * @param {string} memberType - 杆件类型键名
   * @returns {Object|null} 杆件类型配置
   */
  getMemberType(memberType) {
    const types = this.getMemberTypes();
    return types[memberType] || null;
  }

  /**
   * 获取所有连接规则
   * @returns {Object} 连接规则配置
   */
  getConnectionRules() {
    return this.connectionRules?.connection_rules || {};
  }

  /**
   * 获取特定连接规则
   * @param {string} ruleKey - 连接规则键名
   * @returns {Object|null} 连接规则配置
   */
  getConnectionRule(ruleKey) {
    const rules = this.getConnectionRules();
    return rules[ruleKey] || null;
  }

  /**
   * 获取当前结构类型的类型策略
   * @returns {Object} 类型策略配置
   */
  getTypeStrategies() {
    return this.strategies?.type_strategies?.[this.currentStructureType] || {};
  }

  /**
   * 获取特定类型策略
   * @param {string} strategyKey - 策略键名
   * @returns {Object|null} 策略配置
   */
  getTypeStrategy(strategyKey) {
    const strategies = this.getTypeStrategies();
    return strategies[strategyKey] || null;
  }

  /**
   * 获取当前结构类型的连接策略
   * @returns {Object} 连接策略配置
   */
  getConnectionStrategies() {
    return this.strategies?.connection_strategies?.[this.currentStructureType] || {};
  }

  /**
   * 获取特定连接策略
   * @param {string} strategyKey - 策略键名
   * @returns {Object|null} 策略配置
   */
  getConnectionStrategy(strategyKey) {
    const strategies = this.getConnectionStrategies();
    return strategies[strategyKey] || null;
  }

  /**
   * 获取对齐类型描述
   * @returns {Object} 对齐类型描述
   */
  getAlignmentTypes() {
    return this.connectionRules?.alignment_types || {};
  }

  /**
   * 获取锚点描述
   * @returns {Object} 锚点描述
   */
  getAnchorDescriptions() {
    return this.connectionRules?.anchor_descriptions || {};
  }

  /**
   * 获取可用的截面类型
   * @returns {Object} 截面类型配置
   */
  getProfileTypes() {
    return this.memberTypes?.profile_types || {};
  }

  /**
   * 获取可用的材料等级
   * @returns {Object} 材料等级配置
   */
  getMaterialGrades() {
    return this.memberTypes?.material_grades || {};
  }

  /**
   * 验证杆件类型是否适用于特定连接规则
   * @param {string} memberType - 杆件类型
   * @param {string} connectionRule - 连接规则
   * @returns {boolean} 是否适用
   */
  validateConnectionRule(memberType, connectionRule) {
    const rule = this.getConnectionRule(connectionRule);
    if (!rule) return false;

    // 如果规则适用于所有类型
    if (rule.applicable_types.includes('all')) return true;

    // 获取杆件类型的截面类型
    const memberConfig = this.getMemberType(memberType);
    if (!memberConfig) return false;

    const profileType = memberConfig.default_profile?.kind;
    return rule.applicable_types.includes(profileType);
  }

  /**
   * 获取杆件类型的默认连接规则
   * @param {string} memberType - 杆件类型
   * @returns {string|null} 默认连接规则键名
   */
  getDefaultConnectionRule(memberType) {
    const memberConfig = this.getMemberType(memberType);
    return memberConfig?.default_connection_rule || null;
  }

  /**
   * 创建杆件类型配置的副本（用于修改）
   * @param {string} memberType - 杆件类型
   * @returns {Object} 配置副本
   */
  createMemberTypeConfig(memberType) {
    const config = this.getMemberType(memberType);
    if (!config) return null;

    // 创建深拷贝
    const configCopy = JSON.parse(JSON.stringify(config));

    // 添加当前配置状态
    configCopy.member_type = memberType;
    configCopy.current_profile = { ...config.default_profile };
    configCopy.current_connection_rule = config.default_connection_rule;
    configCopy.current_material = config.default_material;

    return configCopy;
  }

  /**
   * 获取所有可用的类型策略选项
   * @returns {Array} 策略选项数组
   */
  getAvailableTypeStrategies() {
    const strategies = this.getTypeStrategies();
    return Object.keys(strategies).map(key => ({
      key,
      name: strategies[key].name,
      description: strategies[key].description
    }));
  }

  /**
   * 获取所有可用的连接策略选项
   * @returns {Array} 策略选项数组
   */
  getAvailableConnectionStrategies() {
    const strategies = this.getConnectionStrategies();
    return Object.keys(strategies).map(key => ({
      key,
      name: strategies[key].name,
      description: strategies[key].description
    }));
  }

  /**
   * 获取所有可用的连接规则选项
   * @returns {Array} 规则选项数组
   */
  getAvailableConnectionRules() {
    const rules = this.getConnectionRules();
    return Object.keys(rules).map(key => ({
      key,
      name: rules[key].name,
      description: rules[key].description
    }));
  }
}

// 创建全局配置加载器实例
export const configLoader = new ConfigLoader();

// 导出配置加载器类
export default ConfigLoader;