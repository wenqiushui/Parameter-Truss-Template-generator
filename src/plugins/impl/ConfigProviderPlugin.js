/**
 * 配置提供者插件实现
 * 专门提供配置管理的插件
 */

import { BasePlugin } from '../BasePlugin.js';
import { ConfigProvider } from '../../providers/ConfigProvider.js';

/**
 * 配置提供者插件
 */
export class ConfigProviderPlugin extends BasePlugin {
  constructor() {
    super({
      name: 'ConfigProvider',
      version: '2.0.0',
      description: '配置提供者插件，管理杆件类型、连接规则和策略配置',
      type: 'config',
      dependencies: [],
      capabilities: [
        'structure_type_config',
        'member_type_config',
        'connection_rule_config',
        'strategy_config',
        'configuration_validation',
        'config_caching'
      ]
    });

    this.configProvider = null;
  }

  /**
   * 初始化插件
   */
  async initialize(context) {
    await super.initialize(context);

    // 创建配置提供者实例
    this.configProvider = new ConfigProvider();

    // 等待配置加载
    await this.configProvider.waitForLoad();

    console.log('ConfigProvider plugin initialized successfully');
  }

  /**
   * 获取结构类型配置
   */
  async getStructureTypeConfig(structureType) {
    this.ensureInitialized();
    return this.configProvider.getStructureTypeConfig(structureType);
  }

  /**
   * 获取杆件类型配置
   */
  async getMemberTypeConfig(structureType, memberType) {
    this.ensureInitialized();
    return this.configProvider.getMemberTypeConfig(structureType, memberType);
  }

  /**
   * 获取所有杆件类型配置
   */
  async getAllMemberTypeConfigs(structureType) {
    this.ensureInitialized();
    return this.configProvider.getAllMemberTypeConfigs(structureType);
  }

  /**
   * 获取策略配置
   */
  async getStrategyConfig(strategyType, strategyName) {
    this.ensureInitialized();
    return this.configProvider.getStrategyConfig(strategyType, strategyName);
  }

  /**
   * 获取连接规则配置
   */
  async getConnectionRuleConfig(ruleName) {
    this.ensureInitialized();
    return this.configProvider.getConnectionRuleConfig(ruleName);
  }

  /**
   * 获取支持的结构类型列表
   */
  async getSupportedStructureTypes() {
    this.ensureInitialized();
    return this.configProvider.getSupportedStructureTypes();
  }

  /**
   * 获取支持的杆件类型列表
   */
  async getSupportedMemberTypes(structureType) {
    this.ensureInitialized();
    return this.configProvider.getSupportedMemberTypes(structureType);
  }

  /**
   * 检查配置是否已加载
   */
  async isLoaded() {
    this.ensureInitialized();
    return this.configProvider.isLoaded();
  }

  /**
   * 等待配置加载完成
   */
  async waitForLoad() {
    this.ensureInitialized();
    return this.configProvider.waitForLoad();
  }

  /**
   * 验证配置完整性
   */
  async validateConfiguration() {
    this.ensureInitialized();
    return this.configProvider.validateConfiguration();
  }

  /**
   * 获取配置统计信息
   */
  async getConfigurationStats() {
    this.ensureInitialized();
    return this.configProvider.getConfigurationStats();
  }

  /**
   * 清除配置缓存
   */
  clearCache() {
    this.ensureInitialized();
    this.configProvider.clearCache();
  }

  /**
   * 获取杆件类型详细信息
   */
  async getMemberTypeDetails(structureType, memberType) {
    this.ensureInitialized();

    const config = await this.getMemberTypeConfig(structureType, memberType);
    if (!config) {
      return null;
    }

    return {
      memberType,
      structureType,
      defaultProfile: config.default_profile,
      defaultMaterial: config.default_material,
      category: config.category,
      description: config.description,
      profileTypes: config.supported_profiles || [],
      materialOptions: config.supported_materials || []
    };
  }

  /**
   * 获取策略详细信息
   */
  async getStrategyDetails(strategyType, strategyName) {
    this.ensureInitialized();

    const config = await this.getStrategyConfig(strategyType, strategyName);
    if (!config) {
      return null;
    }

    return {
      strategyName,
      strategyType,
      description: config.description,
      memberTypeMapping: config.member_type_mapping || {},
      connectionRules: config.connection_rules || {},
      parameters: config.parameters || {},
      supportedStructureTypes: config.supported_structure_types || []
    };
  }

  /**
   * 获取连接规则详细信息
   */
  async getConnectionRuleDetails(ruleName) {
    this.ensureInitialized();

    const config = await this.getConnectionRuleConfig(ruleName);
    if (!config) {
      return null;
    }

    return {
      ruleName,
      description: config.description,
      alignment: config.alignment,
      anchors: config.anchors || {},
      rotation: config.rotation || {},
      applicableMemberTypes: config.applicable_member_types || [],
      parameters: config.parameters || {}
    };
  }

  /**
   * 搜索配置项
   */
  async searchConfig(query, type = 'all') {
    this.ensureInitialized();

    const results = {
      memberTypes: [],
      strategies: [],
      connectionRules: [],
      structureTypes: []
    };

    const lowerQuery = query.toLowerCase();

    if (type === 'all' || type === 'structure_types') {
      const structureTypes = await this.getSupportedStructureTypes();
      results.structureTypes = structureTypes.filter(st =>
        st.toLowerCase().includes(lowerQuery)
      );
    }

    if (type === 'all' || type === 'member_types') {
      for (const structureType of await this.getSupportedStructureTypes()) {
        const memberTypes = await this.getSupportedMemberTypes(structureType);
        const matchingTypes = memberTypes.filter(mt =>
          mt.toLowerCase().includes(lowerQuery)
        );
        results.memberTypes.push(...matchingTypes.map(mt => ({
          memberType: mt,
          structureType
        })));
      }
    }

    return results;
  }

  /**
   * 获取配置健康状态
   */
  async getConfigurationHealth() {
    this.ensureInitialized();

    const validation = await this.validateConfiguration();
    const stats = await this.getConfigurationStats();

    return {
      status: validation.valid ? 'healthy' : 'issues_found',
      validation,
      stats,
      recommendations: this.generateRecommendations(validation, stats)
    };
  }

  /**
   * 生成配置建议
   */
  generateRecommendations(validation, stats) {
    const recommendations = [];

    if (!validation.valid) {
      recommendations.push('修复配置验证错误');
    }

    if (stats.memberTypeCount < 5) {
      recommendations.push('考虑增加更多杆件类型以支持更复杂的结构');
    }

    if (stats.connectionRuleCount < 3) {
      recommendations.push('考虑增加更多连接规则以提供更灵活的连接选项');
    }

    if (stats.typeStrategyCount === 0) {
      recommendations.push('添加类型策略以支持不同的桁架或墙体类型');
    }

    if (stats.cacheSize > 100) {
      recommendations.push('考虑定期清理配置缓存以释放内存');
    }

    return recommendations;
  }

  /**
   * 确保插件已初始化
   */
  ensureInitialized() {
    if (!this.initialized) {
      throw new Error('ConfigProvider plugin is not initialized');
    }
  }

  /**
   * 获取插件状态
   */
  getStatus() {
    const baseStatus = super.getStatus();
    return {
      ...baseStatus,
      hasConfigProvider: !!this.configProvider,
      configProviderType: this.configProvider ? this.configProvider.constructor.name : null
    };
  }

  /**
   * 销毁插件
   */
  async destroy() {
    if (this.configProvider) {
      this.configProvider.clearCache();
      this.configProvider = null;
    }

    await super.destroy();
  }
}