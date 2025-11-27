/**
 * 配置提供者实现
 * 基于现有configLoader实现IConfigProvider接口
 */

import { IConfigProvider } from '../interfaces/IConfigProvider.js';
import { configLoader } from '../config/configLoader.js';

/**
 * 基于configLoader的配置提供者实现
 */
export class ConfigProvider extends IConfigProvider {
  constructor() {
    super();
    this.configLoader = configLoader;
    this.cache = new Map();
  }

  /**
   * 获取结构类型配置
   */
  async getStructureTypeConfig(structureType) {
    const cacheKey = `structure_${structureType}`;
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey);
    }

    await this.waitForLoad();

    const config = {
      structureType,
      memberTypes: this.configLoader.getMemberTypes(),
      connectionRules: this.configLoader.getConnectionRules(),
      typeStrategies: this.configLoader.getTypeStrategies(),
      connectionStrategies: this.configLoader.getConnectionStrategies()
    };

    this.cache.set(cacheKey, config);
    return config;
  }

  /**
   * 获取杆件类型配置
   */
  async getMemberTypeConfig(structureType, memberType) {
    await this.waitForLoad();
    this.configLoader.setStructureType(structureType);

    const memberTypes = this.configLoader.getMemberTypes();
    return memberTypes[memberType] || null;
  }

  /**
   * 获取所有杆件类型配置
   */
  async getAllMemberTypeConfigs(structureType) {
    await this.waitForLoad();
    this.configLoader.setStructureType(structureType);

    return this.configLoader.getMemberTypes();
  }

  /**
   * 获取策略配置
   */
  async getStrategyConfig(strategyType, strategyName) {
    await this.waitForLoad();

    if (strategyType === 'type') {
      return this.configLoader.getTypeStrategy(strategyName);
    } else if (strategyType === 'connection') {
      return this.configLoader.getConnectionStrategy(strategyName);
    }

    return null;
  }

  /**
   * 获取连接规则配置
   */
  async getConnectionRuleConfig(ruleName) {
    await this.waitForLoad();

    const connectionRules = this.configLoader.getConnectionRules();
    return connectionRules[ruleName] || null;
  }

  /**
   * 获取支持的结构类型列表
   */
  async getSupportedStructureTypes() {
    await this.waitForLoad();

    // 基于configLoader的能力推断支持的结构类型
    return ['truss', 'wall'];
  }

  /**
   * 获取支持的杆件类型列表
   */
  async getSupportedMemberTypes(structureType) {
    await this.waitForLoad();
    this.configLoader.setStructureType(structureType);

    const memberTypes = this.configLoader.getMemberTypes();
    return Object.keys(memberTypes);
  }

  /**
   * 检查配置是否已加载
   */
  async isLoaded() {
    return this.configLoader.isLoaded();
  }

  /**
   * 等待配置加载完成
   */
  async waitForLoad() {
    return this.configLoader.waitForLoad();
  }

  /**
   * 验证配置完整性
   */
  async validateConfiguration() {
    await this.waitForLoad();

    const errors = [];
    const warnings = [];

    try {
      // 验证杆件类型配置
      const memberTypes = this.configLoader.getMemberTypes();
      if (!memberTypes || Object.keys(memberTypes).length === 0) {
        errors.push('杆件类型配置为空');
      }

      // 验证连接规则配置
      const connectionRules = this.configLoader.getConnectionRules();
      if (!connectionRules || Object.keys(connectionRules).length === 0) {
        errors.push('连接规则配置为空');
      }

      // 验证策略配置
      const typeStrategies = this.configLoader.getTypeStrategies();
      const connectionStrategies = this.configLoader.getConnectionStrategies();

      if (!typeStrategies || Object.keys(typeStrategies).length === 0) {
        warnings.push('类型策略配置为空');
      }

      if (!connectionStrategies || Object.keys(connectionStrategies).length === 0) {
        warnings.push('连接策略配置为空');
      }

    } catch (error) {
      errors.push(`配置验证过程中发生错误: ${error.message}`);
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * 清除缓存
   */
  clearCache() {
    this.cache.clear();
  }

  /**
   * 获取配置统计信息
   */
  async getConfigurationStats() {
    await this.waitForLoad();

    return {
      memberTypeCount: Object.keys(this.configLoader.getMemberTypes()).length,
      connectionRuleCount: Object.keys(this.configLoader.getConnectionRules()).length,
      typeStrategyCount: Object.keys(this.configLoader.getTypeStrategies()).length,
      connectionStrategyCount: Object.keys(this.configLoader.getConnectionStrategies()).length,
      cacheSize: this.cache.size
    };
  }
}