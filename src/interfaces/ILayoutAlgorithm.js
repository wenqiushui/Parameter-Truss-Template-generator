/**
 * 布局算法接口
 * 定义结构布局生成的抽象接口，解除布局算法与具体实现的耦合
 */

/**
 * 布局算法接口
 */
export class ILayoutAlgorithm {
  /**
   * 构造函数
   * @param {IConfigProvider} configProvider - 配置提供者
   */
  constructor(configProvider) {
    if (!configProvider) {
      throw new Error('ILayoutAlgorithm requires configProvider');
    }
    this.configProvider = configProvider;
    this.templateValidator = null; // 将在初始化时设置
  }

  /**
   * 设置模板验证器
   * @param {ITemplateValidator} templateValidator - 模板验证器
   */
  setTemplateValidator(templateValidator) {
    this.templateValidator = templateValidator;
  }

  /**
   * 生成结构布局
   * @param {Object} template - 模板对象
   * @param {Object} instanceParams - 实例化参数
   * @returns {Promise<Object>} 布局结果 {nodes: Array, members: Array, metadata: Object}
   */
  async generateLayout(template, instanceParams = {}) {
    throw new Error('ILayoutAlgorithm.generateLayout() must be implemented');
  }

  /**
   * 验证输入参数
   * @param {Object} template - 模板对象
   * @param {Object} instanceParams - 实例化参数
   * @returns {Promise<Object>} 验证结果 {valid: boolean, errors: string[]}
   */
  async validateInputs(template, instanceParams = {}) {
    // 如果没有templateValidator，跳过验证
    if (!this.templateValidator) {
      console.warn('No template validator available, skipping validation');
      return { valid: true, errors: [] };
    }

    // 验证模板
    const templateValidation = await this.templateValidator.validateTemplate(template);
    if (!templateValidation.valid) {
      return {
        valid: false,
        errors: [`模板验证失败: ${templateValidation.errors.join(', ')}`]
      };
    }

    // 验证实例化参数
    const instanceValidation = await this.templateValidator.validateTemplateInstance(template, instanceParams);
    if (!instanceValidation.valid) {
      return {
        valid: false,
        errors: [`实例化参数验证失败: ${instanceValidation.errors.join(', ')}`]
      };
    }

    return { valid: true, errors: [] };
  }

  /**
   * 获取算法支持的结构类型
   * @returns {Array<string>} 结构类型列表
   */
  getSupportedStructureTypes() {
    throw new Error('ILayoutAlgorithm.getSupportedStructureTypes() must be implemented');
  }

  /**
   * 检查是否支持指定的结构类型
   * @param {string} structureType - 结构类型
   * @returns {boolean} 是否支持
   */
  supportsStructureType(structureType) {
    const supportedTypes = this.getSupportedStructureTypes();
    return supportedTypes.includes(structureType);
  }

  /**
   * 获取算法元数据
   * @returns {Object} 算法元数据
   */
  getAlgorithmMetadata() {
    return {
      name: this.constructor.name,
      version: '1.0.0',
      description: '基础布局算法',
      supportedStructureTypes: this.getSupportedStructureTypes(),
      capabilities: []
    };
  }

  /**
   * 应用杆件配置
   * @param {Array} members - 杆件数组
   * @param {Object} memberConfigs - 杆件配置
   * @returns {Array} 应用配置后的杆件数组
   */
  applyMemberConfigs(members, memberConfigs) {
    if (!memberConfigs) {
      return members;
    }

    return members.map(member => {
      const config = memberConfigs[member.type];
      if (config) {
        return {
          ...member,
          profile: config.profile_override || member.profile,
          material: config.material_override || member.material,
          connectionRule: config.connection_rule_override || member.connectionRule
        };
      }
      return member;
    });
  }

  /**
   * 验证生成的布局
   * @param {Object} layout - 布局结果
   * @returns {Object} 验证结果 {valid: boolean, errors: string[], warnings: string[]}
   */
  validateGeneratedLayout(layout) {
    const errors = [];
    const warnings = [];

    if (!layout.nodes || !Array.isArray(layout.nodes)) {
      errors.push('布局缺少有效的节点数组');
    }

    if (!layout.members || !Array.isArray(layout.members)) {
      errors.push('布局缺少有效的杆件数组');
    }

    // 验证节点引用
    if (layout.nodes && layout.members) {
      layout.members.forEach((member, index) => {
        // 支持两种节点引用方式：
        // 1. 通过节点索引（nodes 是 THREE.Vector3 数组）
        // 2. 通过节点 id（nodes 是带有 id 属性的对象数组）
        
        if (member.nodes && Array.isArray(member.nodes)) {
          // 方式 1：通过节点索引引用（使用 member.nodes 数组）
          const startIndex = member.nodes[0];
          const endIndex = member.nodes[1];
          
          if (startIndex < 0 || startIndex >= layout.nodes.length) {
            errors.push(`杆件 ${index} 的起始节点索引 ${startIndex} 超出范围`);
          }
          if (endIndex < 0 || endIndex >= layout.nodes.length) {
            errors.push(`杆件 ${index} 的终止节点索引 ${endIndex} 超出范围`);
          }
        } else if (member.startNodeId !== undefined && member.endNodeId !== undefined) {
          // 方式 2：通过 startNodeId 和 endNodeId 属性引用
          const startRef = member.startNodeId;
          const endRef = member.endNodeId;
          
          // 检查节点是否有 id 属性
          const hasNodeIds = layout.nodes.some(node => node.id !== undefined);
          
          if (hasNodeIds) {
            // 如果节点有 id 属性，验证 id 引用
            const nodeIds = new Set(layout.nodes.map(node => node.id));
            
            if (!nodeIds.has(startRef)) {
              errors.push(`杆件 ${index} 的起始节点 ${startRef} 不存在`);
            }
            if (!nodeIds.has(endRef)) {
              errors.push(`杆件 ${index} 的终止节点 ${endRef} 不存在`);
            }
          } else {
            // 如果节点没有 id 属性，将 startNodeId 和 endNodeId 作为索引验证
            const startIndex = Number(startRef);
            const endIndex = Number(endRef);
            
            if (isNaN(startIndex) || startIndex < 0 || startIndex >= layout.nodes.length) {
              errors.push(`杆件 ${index} 的起始节点 ${startRef} 不存在`);
            }
            if (isNaN(endIndex) || endIndex < 0 || endIndex >= layout.nodes.length) {
              errors.push(`杆件 ${index} 的终止节点 ${endRef} 不存在`);
            }
          }
        }
      });
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }
}