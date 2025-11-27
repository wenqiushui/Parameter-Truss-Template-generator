/**
 * 插件管理器
 * 负责插件的注册、初始化、生命周期管理和依赖解析
 */

import { BasePlugin } from '../plugins/BasePlugin.js';
import { ITemplatePlugin } from '../plugins/TemplatePlugin.js';
import { ILayoutPlugin } from '../plugins/LayoutPlugin.js';

/**
 * 插件管理器实现
 */
export class PluginManager {
  constructor() {
    this.plugins = new Map(); // 插件实例
    this.pluginMetadata = new Map(); // 插件元数据
    this.dependencies = new Map(); // 依赖关系
    this.initialized = false;
    this.initializationOrder = [];
  }

  /**
   * 注册插件
   * @param {BasePlugin} plugin - 插件实例
   * @param {string} alias - 插件别名（可选）
   */
  async registerPlugin(plugin, alias = null) {
    if (!(plugin instanceof BasePlugin)) {
      throw new Error('Plugin must extend BasePlugin');
    }

    const metadata = plugin.getMetadata();
    const pluginName = alias || metadata.name;

    // 检查是否已注册
    if (this.plugins.has(pluginName)) {
      throw new Error(`Plugin ${pluginName} is already registered`);
    }

    // 验证插件元数据
    this.validatePluginMetadata(metadata);

    // 注册插件
    this.plugins.set(pluginName, plugin);
    this.pluginMetadata.set(pluginName, metadata);
    this.dependencies.set(pluginName, metadata.dependencies || []);

    console.log(`Plugin ${pluginName} registered successfully`);
    return pluginName;
  }

  /**
   * 批量注册插件
   * @param {Array<{plugin: BasePlugin, alias?: string}>} plugins - 插件列表
   */
  async registerPlugins(plugins) {
    const results = [];

    for (const { plugin, alias } of plugins) {
      try {
        const pluginName = await this.registerPlugin(plugin, alias);
        results.push({ pluginName, success: true });
      } catch (error) {
        results.push({
          pluginName: alias || plugin.getMetadata().name,
          success: false,
          error: error.message
        });
      }
    }

    return results;
  }

  /**
   * 初始化所有插件
   */
  async initializeAll() {
    if (this.initialized) {
      console.warn('PluginManager is already initialized');
      return;
    }

    // 解析依赖并确定初始化顺序
    const order = this.resolveInitializationOrder();
    this.initializationOrder = order;

    // 创建插件上下文
    const context = new PluginContext(this);

    // 按顺序初始化插件
    for (const pluginName of order) {
      const plugin = this.plugins.get(pluginName);
      if (!plugin) {
        throw new Error(`Plugin ${pluginName} not found during initialization`);
      }

      try {
        await plugin.initialize(context);
        console.log(`Plugin ${pluginName} initialized successfully`);
      } catch (error) {
        console.error(`Failed to initialize plugin ${pluginName}:`, error);
        throw new Error(`Plugin ${pluginName} initialization failed: ${error.message}`);
      }
    }

    this.initialized = true;
    console.log('All plugins initialized successfully');
  }

  /**
   * 初始化特定插件
   * @param {string} pluginName - 插件名称
   */
  async initializePlugin(pluginName) {
    const plugin = this.plugins.get(pluginName);
    if (!plugin) {
      throw new Error(`Plugin ${pluginName} is not registered`);
    }

    if (plugin.isInitialized()) {
      console.warn(`Plugin ${pluginName} is already initialized`);
      return;
    }

    // 检查依赖
    const deps = this.dependencies.get(pluginName);
    for (const depName of deps) {
      const depPlugin = this.plugins.get(depName);
      if (!depPlugin || !depPlugin.isInitialized()) {
        throw new Error(`Plugin ${pluginName} requires ${depName} to be initialized first`);
      }
    }

    // 创建插件上下文
    const context = new PluginContext(this);

    // 初始化插件
    await plugin.initialize(context);
    console.log(`Plugin ${pluginName} initialized successfully`);
  }

  /**
   * 解析初始化顺序
   */
  resolveInitializationOrder() {
    const visited = new Set();
    const visiting = new Set();
    const order = [];

    const visit = (pluginName) => {
      if (visiting.has(pluginName)) {
        throw new Error(`Circular dependency detected involving ${pluginName}`);
      }

      if (visited.has(pluginName)) {
        return;
      }

      visiting.add(pluginName);

      const deps = this.dependencies.get(pluginName) || [];
      for (const dep of deps) {
        if (!this.plugins.has(dep)) {
          throw new Error(`Plugin ${pluginName} requires dependency ${dep} which is not registered`);
        }
        visit(dep);
      }

      visiting.delete(pluginName);
      visited.add(pluginName);
      order.push(pluginName);
    };

    // 访问所有插件
    for (const pluginName of this.plugins.keys()) {
      visit(pluginName);
    }

    return order;
  }

  /**
   * 获取插件
   * @param {string} pluginName - 插件名称
   * @returns {BasePlugin|null} 插件实例
   */
  getPlugin(pluginName) {
    const plugin = this.plugins.get(pluginName);
    return plugin || null;
  }

  /**
   * 检查插件是否存在
   * @param {string} pluginName - 插件名称
   * @returns {boolean} 是否存在
   */
  hasPlugin(pluginName) {
    return this.plugins.has(pluginName);
  }

  /**
   * 获取插件元数据
   * @param {string} pluginName - 插件名称
   * @returns {Object|null} 插件元数据
   */
  getPluginMetadata(pluginName) {
    return this.pluginMetadata.get(pluginName) || null;
  }

  /**
   * 获取所有已注册的插件
   * @returns {Array<string>} 插件名称列表
   */
  getRegisteredPlugins() {
    return Array.from(this.plugins.keys());
  }

  /**
   * 获取已初始化的插件
   * @returns {Array<string>} 插件名称列表
   */
  getInitializedPlugins() {
    const initialized = [];
    for (const [name, plugin] of this.plugins) {
      if (plugin.isInitialized()) {
        initialized.push(name);
      }
    }
    return initialized;
  }

  /**
   * 按类型获取插件
   * @param {string} type - 插件类型
   * @returns {Array<BasePlugin>} 插件实例列表
   */
  getPluginsByType(type) {
    const plugins = [];
    for (const [name, plugin] of this.plugins) {
      if (plugin.getMetadata().type === type) {
        plugins.push(plugin);
      }
    }
    return plugins;
  }

  /**
   * 获取插件状态
   */
  getPluginManagerStatus() {
    return {
      initialized: this.initialized,
      registeredCount: this.plugins.size,
      initializedCount: this.getInitializedPlugins().length,
      plugins: Array.from(this.plugins.keys()).map(name => ({
        name,
        metadata: this.pluginMetadata.get(name),
        initialized: this.plugins.get(name).isInitialized(),
        status: this.plugins.get(name).getStatus()
      })),
      initializationOrder: this.initializationOrder
    };
  }

  /**
   * 销毁特定插件
   * @param {string} pluginName - 插件名称
   */
  async destroyPlugin(pluginName) {
    const plugin = this.plugins.get(pluginName);
    if (!plugin) {
      throw new Error(`Plugin ${pluginName} is not registered`);
    }

    // 检查是否有其他插件依赖此插件
    for (const [name, deps] of this.dependencies) {
      if (name !== pluginName && deps.includes(pluginName)) {
        const depPlugin = this.plugins.get(name);
        if (depPlugin && depPlugin.isInitialized()) {
          throw new Error(`Cannot destroy plugin ${pluginName}: ${name} depends on it`);
        }
      }
    }

    await plugin.destroy();
    console.log(`Plugin ${pluginName} destroyed successfully`);
  }

  /**
   * 销毁所有插件
   */
  async destroyAll() {
    // 按初始化顺序的逆序销毁
    const reverseOrder = [...this.initializationOrder].reverse();

    for (const pluginName of reverseOrder) {
      const plugin = this.plugins.get(pluginName);
      if (plugin && plugin.isInitialized()) {
        try {
          await plugin.destroy();
          console.log(`Plugin ${pluginName} destroyed successfully`);
        } catch (error) {
          console.error(`Failed to destroy plugin ${pluginName}:`, error);
        }
      }
    }

    this.initialized = false;
    console.log('All plugins destroyed');
  }

  /**
   * 卸载插件
   * @param {string} pluginName - 插件名称
   */
  async unregisterPlugin(pluginName) {
    // 先销毁插件
    if (this.plugins.has(pluginName)) {
      await this.destroyPlugin(pluginName);
    }

    // 移除注册
    this.plugins.delete(pluginName);
    this.pluginMetadata.delete(pluginName);
    this.dependencies.delete(pluginName);

    console.log(`Plugin ${pluginName} unregistered successfully`);
  }

  /**
   * 验证插件元数据
   */
  validatePluginMetadata(metadata) {
    const requiredFields = ['name', 'version', 'description', 'type'];

    for (const field of requiredFields) {
      if (!metadata[field]) {
        throw new Error(`Plugin metadata missing required field: ${field}`);
      }
    }

    if (typeof metadata.version !== 'string' || !metadata.version.match(/^\d+\.\d+\.\d+$/)) {
      throw new Error('Plugin version must be in semver format (e.g., 1.0.0)');
    }
  }
}

/**
 * 插件上下文
 * 为插件提供访问其他插件和管理器的能力
 */
class PluginContext {
  constructor(pluginManager) {
    this.pluginManager = pluginManager;
  }

  /**
   * 获取插件
   * @param {string} pluginName - 插件名称
   * @returns {BasePlugin} 插件实例
   */
  getPlugin(pluginName) {
    const plugin = this.pluginManager.getPlugin(pluginName);
    if (!plugin) {
      throw new Error(`Plugin ${pluginName} not found`);
    }
    return plugin;
  }

  /**
   * 检查插件是否存在
   * @param {string} pluginName - 插件名称
   * @returns {boolean} 是否存在
   */
  hasPlugin(pluginName) {
    return this.pluginManager.hasPlugin(pluginName);
  }

  /**
   * 获取插件元数据
   * @param {string} pluginName - 插件名称
   * @returns {Object} 插件元数据
   */
  getPluginMetadata(pluginName) {
    const metadata = this.pluginManager.getPluginMetadata(pluginName);
    if (!metadata) {
      throw new Error(`Plugin ${pluginName} metadata not found`);
    }
    return metadata;
  }

  /**
   * 按类型获取插件
   * @param {string} type - 插件类型
   * @returns {Array<BasePlugin>} 插件实例列表
   */
  getPluginsByType(type) {
    return this.pluginManager.getPluginsByType(type);
  }

  /**
   * 获取所有已注册的插件
   * @returns {Array<string>} 插件名称列表
   */
  getRegisteredPlugins() {
    return this.pluginManager.getRegisteredPlugins();
  }
}