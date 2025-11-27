/**
 * 插件初始化器
 * 提供统一的插件初始化和配置接口
 */

import { PluginManager } from './PluginManager.js';
import { ConfigProviderPlugin } from '../plugins/impl/ConfigProviderPlugin.js';
import { ConfigurableTemplatePlugin } from '../plugins/impl/ConfigurableTemplatePlugin.js';
import { TrussLayoutPlugin } from '../plugins/impl/TrussLayoutPlugin.js';
import { WallLayoutPlugin } from '../plugins/impl/WallLayoutPlugin.js';

/**
 * 插件初始化器
 */
export class PluginInitializer {
  constructor() {
    this.pluginManager = new PluginManager();
    this.initialized = false;
    this.initializationConfig = {
      autoInitialize: true,
      validateOnInit: true,
      enableCaching: true,
      logLevel: 'info'
    };
  }

  /**
   * 初始化所有插件
   * @param {Object} config - 初始化配置
   */
  async initializePlugins(config = {}) {
    if (this.initialized) {
      console.warn('PluginInitializer is already initialized');
      return this.pluginManager;
    }

    // 合并配置
    const finalConfig = { ...this.initializationConfig, ...config };

    try {
      // 注册核心插件
      await this.registerCorePlugins();

      // 初始化所有插件
      if (finalConfig.autoInitialize) {
        await this.pluginManager.initializeAll();
      }

      // 验证插件状态
      if (finalConfig.validateOnInit) {
        await this.validatePluginHealth();
      }

      this.initialized = true;
      console.log('PluginInitializer initialized successfully');

      return this.pluginManager;

    } catch (error) {
      console.error('PluginInitializer initialization failed:', error);
      throw error;
    }
  }

  /**
   * 注册核心插件 - 简化版本避免循环依赖
   */
  async registerCorePlugins() {
    try {
      console.log('开始注册核心插件...');

      // 顺序注册插件，避免依赖冲突
      // 1. 首先注册ConfigProvider，其他插件依赖它
      const configProvider = new ConfigProviderPlugin();
      await this.pluginManager.registerPlugin(configProvider, 'ConfigProvider');
      console.log('✅ ConfigProvider 注册成功');

      // 2. 注册TemplateValidator，使用SimpleValidator避免循环依赖
      const templateValidator = new ConfigurableTemplatePlugin();
      await this.pluginManager.registerPlugin(templateValidator, 'TemplateValidator');
      console.log('✅ TemplateValidator 注册成功');

      // 3. 最后注册Layout插件，它们依赖前两个插件
      const trussLayout = new TrussLayoutPlugin();
      await this.pluginManager.registerPlugin(trussLayout, 'TrussLayout');
      console.log('✅ TrussLayout 注册成功');

      const wallLayout = new WallLayoutPlugin();
      await this.pluginManager.registerPlugin(wallLayout, 'WallLayout');
      console.log('✅ WallLayout 注册成功');

      console.log('所有核心插件注册成功');

    } catch (error) {
      console.error('插件注册失败:', error);
      throw new Error(`插件注册失败: ${error.message}`);
    }
  }

  /**
   * 验证插件健康状态
   */
  async validatePluginHealth() {
    const status = this.pluginManager.getPluginManagerStatus();

    if (!status.initialized) {
      throw new Error('PluginManager is not properly initialized');
    }

    const uninitializedPlugins = status.registeredCount - status.initializedCount;
    if (uninitializedPlugins > 0) {
      console.warn(`${uninitializedPlugins} plugins are not initialized`);
    }

    // 验证核心插件
    const corePlugins = ['ConfigProvider', 'TemplateValidator', 'TrussLayout', 'WallLayout'];
    const missingPlugins = corePlugins.filter(name => !status.plugins.find(p => p.name === name));
    if (missingPlugins.length > 0) {
      throw new Error(`Missing core plugins: ${missingPlugins.join(', ')}`);
    }

    // 验证配置提供者
    const configProvider = this.pluginManager.getPlugin('ConfigProvider');
    if (configProvider) {
      const configHealth = await configProvider.getConfigurationHealth();
      if (configHealth.status !== 'healthy') {
        console.warn('Configuration provider has issues:', configHealth.validation.errors);
      }
    }

    console.log('Plugin health validation completed');
    return true;
  }

  /**
   * 获取插件管理器
   */
  getPluginManager() {
    if (!this.initialized) {
      throw new Error('PluginInitializer is not initialized. Call initializePlugins() first.');
    }
    return this.pluginManager;
  }

  /**
   * 获取特定插件
   * @param {string} pluginName - 插件名称
   */
  getPlugin(pluginName) {
    if (!this.initialized) {
      throw new Error('PluginInitializer is not initialized. Call initializePlugins() first.');
    }
    return this.pluginManager.getPlugin(pluginName);
  }

  /**
   * 获取系统状态
   */
  async getSystemStatus() {
    if (!this.initialized) {
      return { initialized: false, error: 'Not initialized' };
    }

    const pluginManagerStatus = this.pluginManager.getPluginManagerStatus();
    const configProvider = this.pluginManager.getPlugin('ConfigProvider');
    const templateValidator = this.pluginManager.getPlugin('TemplateValidator');

    const systemStatus = {
      initialized: true,
      pluginManager: pluginManagerStatus,
      configuration: configProvider ? await configProvider.getConfigurationHealth() : null,
      templateValidator: templateValidator ? templateValidator.getDetailedValidationStats() : null,
      capabilities: this.getSystemCapabilities(),
      performance: await this.getPerformanceMetrics()
    };

    return systemStatus;
  }

  /**
   * 获取系统能力
   */
  getSystemCapabilities() {
    const capabilities = {
      supportedStructureTypes: [],
      layoutAlgorithms: [],
      templateFeatures: [],
      configFeatures: []
    };

    // 收集各插件的能力
    const trussLayout = this.pluginManager.getPlugin('TrussLayout');
    if (trussLayout && trussLayout.isInitialized()) {
      capabilities.supportedStructureTypes.push('truss');
      capabilities.layoutAlgorithms.push('truss');
      capabilities.layoutAlgorithms.push(...trussLayout.getSupportedTrussTypes());
    }

    const wallLayout = this.pluginManager.getPlugin('WallLayout');
    if (wallLayout && wallLayout.isInitialized()) {
      capabilities.supportedStructureTypes.push('wall');
      capabilities.layoutAlgorithms.push('wall');
      capabilities.layoutAlgorithms.push(...wallLayout.getSupportedWallTypes());
    }

    const templateValidator = this.pluginManager.getPlugin('TemplateValidator');
    if (templateValidator && templateValidator.isInitialized()) {
      capabilities.templateFeatures = templateValidator.getMetadata().capabilities;
      capabilities.supportedStructureTypes.push(...templateValidator.getSupportedStructureTypes().map(t => t.id));
    }

    const configProvider = this.pluginManager.getPlugin('ConfigProvider');
    if (configProvider && configProvider.isInitialized()) {
      capabilities.configFeatures = configProvider.getMetadata().capabilities;
    }

    // 去重
    capabilities.supportedStructureTypes = [...new Set(capabilities.supportedStructureTypes)];
    capabilities.layoutAlgorithms = [...new Set(capabilities.layoutAlgorithms)];

    return capabilities;
  }

  /**
   * 获取性能指标
   */
  async getPerformanceMetrics() {
    const metrics = {
      initializationTime: Date.now(), // 简化实现
      pluginCount: this.pluginManager.getRegisteredPlugins().length,
      initializedPluginCount: this.pluginManager.getInitializedPlugins().length,
      cacheSize: 0,
      memoryUsage: 'N/A'
    };

    // 收集缓存信息
    const configProvider = this.pluginManager.getPlugin('ConfigProvider');
    if (configProvider) {
      try {
        const stats = await configProvider.getConfigurationStats();
        metrics.cacheSize += stats.cacheSize || 0;
      } catch (error) {
        console.warn('Failed to get config provider stats:', error);
      }
    }

    const templateValidator = this.pluginManager.getPlugin('TemplateValidator');
    if (templateValidator) {
      try {
        const stats = templateValidator.getDetailedValidationStats();
        metrics.cacheSize += stats.cacheSize || 0;
      } catch (error) {
        console.warn('Failed to get template validator stats:', error);
      }
    }

    return metrics;
  }

  /**
   * 重置系统
   */
  async reset() {
    if (this.initialized) {
      try {
        await this.pluginManager.destroyAll();
      } catch (error) {
        console.warn('Error during plugin destruction:', error);
      }

      this.pluginManager = new PluginManager();
      this.initialized = false;
    }

    console.log('PluginInitializer reset completed');
  }

  /**
   * 创建默认配置的初始化器
   */
  static createDefault() {
    return new PluginInitializer();
  }

  /**
   * 创建自定义配置的初始化器
   */
  static createCustom(config) {
    const initializer = new PluginInitializer();
    initializer.initializationConfig = { ...initializer.initializationConfig, ...config };
    return initializer;
  }
}

// 创建默认实例
export const defaultPluginInitializer = PluginInitializer.createDefault();