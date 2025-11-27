/**
 * 导出控制器 - 管理数据导出功能
 * 基于新插件架构的导出控制器
 */

/**
 * 导出控制器类
 */
export class ExportController {
  constructor(pluginManager, uiManager) {
    this.pluginManager = pluginManager;
    this.uiManager = uiManager;
  }

  /**
   * 初始化控制器
   */
  async initialize() {
    console.log('📤 初始化导出控制器...');
    console.log('✅ 导出控制器初始化完成');
  }

  /**
   * 导出结构
   */
  async exportStructure(structure, format = 'json', fileName = null) {
    try {
      console.log(`📤 导出结构，格式: ${format}`);

      let result;

      switch (format.toLowerCase()) {
        case 'json':
          result = await this.exportAsJSON(structure, fileName);
          break;
        case 'instance':
          result = await this.exportAsInstance(structure, fileName);
          break;
        case 'ifc':
          result = await this.exportAsIFC(structure, fileName);
          break;
        case 'svg':
          result = await this.exportAsSVG(structure, fileName);
          break;
        default:
          throw new Error(`不支持的导出格式: ${format}`);
      }

      console.log('✅ 结构导出完成');
      return result;

    } catch (error) {
      console.error('结构导出失败:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * 导出为JSON格式
   */
  async exportAsJSON(structure, fileName = null) {
    const exportData = {
      metadata: {
        exportedAt: new Date().toISOString(),
        structureType: structure.metadata?.structureType || 'unknown',
        algorithm: structure.metadata?.algorithm || 'unknown',
        nodeCount: structure.nodes?.length || 0,
        memberCount: structure.members?.length || 0,
        version: '2.0'
      },
      nodes: (structure.nodes || []).map(node => ({
        id: node.id,
        type: node.type || 'unknown',
        position: {
          x: node.position.x,
          y: node.position.y,
          z: node.position.z
        }
      })),
      members: (structure.members || []).map(member => ({
        id: member.id,
        type: member.type,
        name: member.name || '',
        startNode: member.startNodeId,
        endNode: member.endNodeId,
        profile: member.profile || null,
        material: member.material || null,
        connectionRule: member.connectionRule || null,
        length: this.calculateMemberLength(member, structure.nodes)
      })),
      statistics: this.calculateStatistics(structure)
    };

    const finalFileName = fileName || `structure_${structure.metadata?.structureType || 'unknown'}_${Date.now()}.json`;

    return {
      success: true,
      content: JSON.stringify(exportData, null, 2),
      fileName: finalFileName,
      mimeType: 'application/json'
    };
  }

  /**
   * 导出为实例格式
   */
  async exportAsInstance(structure, fileName = null) {
    const instanceData = {
      instance_id: `instance_${Date.now()}`,
      template_id: structure.metadata?.templateId || 'custom',
      structure_type: structure.metadata?.structureType || 'unknown',
      layout_config: structure.metadata?.layoutConfig || {},
      layout_params: structure.metadata?.layoutParams || {},
      member_configs: structure.metadata?.memberConfigs || {},
      output_config: {
        ifc_version: "IFC4",
        svg_annotations: true,
        member_list_format: "detailed"
      },
      created_at: new Date().toISOString(),
      nodes: structure.nodes || [],
      members: structure.members || []
    };

    const finalFileName = fileName || `instance_${structure.metadata?.structureType || 'unknown'}_${Date.now()}.json`;

    return {
      success: true,
      content: JSON.stringify(instanceData, null, 2),
      fileName: finalFileName,
      mimeType: 'application/json'
    };
  }

  /**
   * 导出为IFC格式（占位符实现）
   */
  async exportAsIFC(structure, fileName = null) {
    // 这是一个简化的IFC导出示例
    // 实际实现需要完整的IFC库支持

    const ifcContent = this.generateIFCContent(structure);
    const finalFileName = fileName || `structure_${structure.metadata?.structureType || 'unknown'}_${Date.now()}.ifc`;

    return {
      success: true,
      content: ifcContent,
      fileName: finalFileName,
      mimeType: 'application/ifc'
    };
  }

  /**
   * 生成IFC内容（简化版）
   */
  generateIFCContent(structure) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '');

    let ifcContent = `ISO-10303-21;
HEADER;
FILE_DESCRIPTION(('ViewDefinition [CoordinationView]'),'2;1');
FILE_NAME('${structure.metadata?.structureType || 'structure'}.ifc','${timestamp}',('Wall-Gen-Config System'),(''),'Structural Analysis Model','');
FILE_SCHEMA(('IFC4X1'));
ENDSEC;

DATA;

`;

    // 添加项目信息
    ifcContent += `#1 = IFCPROJECT('1${timestamp}',#2,$,$,$,$,$,$,#14);
#2 = IFCOWNERHISTORY(#9,#10,$,.ADDED.,$,$,$,#11);
#3 = IFCPERSON($,'','Wall-Gen-Config',$,$,$,$,$);
#4 = IFCORGANIZATION($,'Wall-Gen-Config System',$,$,$);
#5 = IFCPERSONANDORGANIZATION(#3,#4,$);
#6 = IFCAPPLICATION(#4,'2.0','Wall-Gen-Config','');
#7 = IFCUNITASSIGNMENT((#8,#19));
#8 = IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.);
#9 = IFCPERSON($,'','',$,$,$,$,$);
#10 = IFCORGANIZATION($,'',$,$,$);
#11 = IFCPERSONANDORGANIZATION(#3,#4,$);
#12 = IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.0E-5,#13,#14);
#13 = IFCAXIS2PLACEMENT3D(#15,$,$,$);
#14 = IFCDIRECTION((0.,0.,1.));
#15 = IFCCARTESIANPOINT((0.,0.,0.));

`;

    // 添加节点
    structure.nodes?.forEach((node, index) => {
      const nodeId = 100 + index;
      const x = node.position.x / 1000; // 转换为米
      const y = node.position.y / 1000;
      const z = node.position.z / 1000;

      ifcContent += `#${nodeId} = IFCCARTESIANPOINT((${x.toFixed(6)},${y.toFixed(6)},${z.toFixed(6)}));
`;
    });

    // 添加杆件
    let memberId = 1000;
    structure.members?.forEach(member => {
      const startIndex = structure.nodes?.findIndex(n => n.id === member.startNodeId);
      const endIndex = structure.nodes?.findIndex(n => n.id === member.endNodeId);

      if (startIndex >= 0 && endIndex >= 0) {
        const startNodeId = 100 + startIndex;
        const endNodeId = 100 + endIndex;

        ifcContent += `#${memberId} = IFCSTRUCTURALCURVEMEMBER('${member.id}',#1,$,$,$,#${memberId + 1},${member.type},.MEMBER.);
#${memberId + 1} = IFCSTRUCTURALCURVEMEMBERCONNECTION(#${startNodeId});
#${memberId + 2} = IFCSTRUCTURALCURVEMEMBERCONNECTION(#${endNodeId});
`;
        memberId += 3;
      }
    });

    ifcContent += `ENDSEC;
END-ISO-10303-21;`;

    return ifcContent;
  }

  /**
   * 导出为SVG格式（占位符实现）
   */
  async exportAsSVG(structure, fileName = null) {
    const svgContent = this.generateSVGContent(structure);
    const finalFileName = fileName || `structure_${structure.metadata?.structureType || 'unknown'}_${Date.now()}.svg`;

    return {
      success: true,
      content: svgContent,
      fileName: finalFileName,
      mimeType: 'image/svg+xml'
    };
  }

  /**
   * 生成SVG内容（简化版）
   */
  generateSVGContent(structure) {
    const scale = 0.1; // 缩放因子
    const width = 800;
    const height = 600;

    let svgContent = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <style>
      .member-top-chord { stroke: #0066cc; stroke-width: 3; fill: none; }
      .member-bottom-chord { stroke: #00cc66; stroke-width: 3; fill: none; }
      .member-web-diagonal { stroke: #cc6600; stroke-width: 2; fill: none; }
      .member-vertical-post { stroke: #cc0066; stroke-width: 2; fill: none; }
      .node { fill: #ff0000; }
      .annotation { font-family: Arial, sans-serif; font-size: 12px; fill: #333; }
    </style>
  </defs>
  <rect width="${width}" height="${height}" fill="white" stroke="black"/>
  <g transform="translate(400, 50)">
`;

    // 添加杆件
    structure.members?.forEach(member => {
      const startNode = structure.nodes?.find(n => n.id === member.startNodeId);
      const endNode = structure.nodes?.find(n => n.id === member.endNodeId);

      if (startNode && endNode) {
        const x1 = startNode.position.x * scale;
        const y1 = -startNode.position.y * scale; // Y轴翻转
        const x2 = endNode.position.x * scale;
        const y2 = -endNode.position.y * scale;

        const cssClass = this.getSVGCssClass(member.type);
        svgContent += `    <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${cssClass}"/>
`;
      }
    });

    // 添加节点
    structure.nodes?.forEach(node => {
      const x = node.position.x * scale;
      const y = -node.position.y * scale;
      svgContent += `    <circle cx="${x}" cy="${y}" r="3" class="node"/>
`;
    });

    // 添加标注
    svgContent += `    <text x="0" y="450" class="annotation">${structure.metadata?.structureType || 'Structure'} - ${structure.nodes?.length || 0} nodes, ${structure.members?.length || 0} members</text>
    <text x="0" y="470" class="annotation">Generated: ${new Date().toLocaleString()}</text>
  </g>
</svg>`;

    return svgContent;
  }

  /**
   * 获取SVG CSS类名
   */
  getSVGCssClass(memberType) {
    const classMap = {
      'TOP_CHORD': 'member-top-chord',
      'BOTTOM_CHORD': 'member-bottom-chord',
      'WEB_DIAGONAL': 'member-web-diagonal',
      'VERTICAL_POST': 'member-vertical-post',
      'BOTTOM_TRACK': 'member-bottom-chord',
      'TOP_TRACK': 'member-top-chord',
      'FIELD_STUD': 'member-web-diagonal',
      'JAMB_STUD': 'member-vertical-post',
      'HEADER': 'member-top-chord',
      'SILL': 'member-bottom-chord'
    };
    return classMap[memberType] || '';
  }

  /**
   * 计算杆件长度
   */
  calculateMemberLength(member, nodes) {
    const startNode = nodes?.find(n => n.id === member.startNodeId);
    const endNode = nodes?.find(n => n.id === member.endNodeId);

    if (startNode && endNode) {
      return startNode.position.distanceTo(endNode.position);
    }
    return 0;
  }

  /**
   * 计算统计信息
   */
  calculateStatistics(structure) {
    const stats = {
      memberTypes: {},
      totalMemberLength: 0,
      boundingBox: null
    };

    // 统计杆件类型
    structure.members?.forEach(member => {
      stats.memberTypes[member.type] = (stats.memberTypes[member.type] || 0) + 1;
      stats.totalMemberLength += this.calculateMemberLength(member, structure.nodes);
    });

    // 计算包围盒
    if (structure.nodes && structure.nodes.length > 0) {
      const min = { x: Infinity, y: Infinity, z: Infinity };
      const max = { x: -Infinity, y: -Infinity, z: -Infinity };

      structure.nodes.forEach(node => {
        min.x = Math.min(min.x, node.position.x);
        min.y = Math.min(min.y, node.position.y);
        min.z = Math.min(min.z, node.position.z);
        max.x = Math.max(max.x, node.position.x);
        max.y = Math.max(max.y, node.position.y);
        max.z = Math.max(max.z, node.position.z);
      });

      stats.boundingBox = {
        min: min,
        max: max,
        width: max.x - min.x,
        height: max.y - min.y,
        depth: max.z - min.z
      };
    }

    return stats;
  }

  /**
   * 批量导出
   */
  async batchExport(structures, formats, baseFileName = 'structure') {
    const results = [];

    for (const structure of structures) {
      const structureResults = {};

      for (const format of formats) {
        try {
          const fileName = `${baseFileName}_${structure.metadata?.structureType || 'unknown'}_${Date.now()}.${format}`;
          const result = await this.exportStructure(structure, format, fileName);
          structureResults[format] = result;
        } catch (error) {
          structureResults[format] = {
            success: false,
            error: error.message
          };
        }
      }

      results.push({
        structureId: structure.metadata?.templateId || 'unknown',
        structureType: structure.metadata?.structureType || 'unknown',
        exports: structureResults
      });
    }

    return {
      success: true,
      results: results,
      totalStructures: structures.length,
      totalFormats: formats.length
    };
  }

  /**
   * 获取导出预览
   */
  async getExportPreview(structure, format) {
    try {
      // 生成一个小的样本用于预览
      const sampleStructure = {
        ...structure,
        nodes: structure.nodes?.slice(0, 5) || [],
        members: structure.members?.slice(0, 10) || []
      };

      const result = await this.exportStructure(sampleStructure, format);

      // 限制内容大小用于预览
      const maxPreviewSize = 1000;
      let previewContent = result.content;

      if (previewContent.length > maxPreviewSize) {
        previewContent = previewContent.substring(0, maxPreviewSize) + '\n... (truncated for preview)';
      }

      return {
        success: true,
        content: previewContent,
        estimatedFullSize: result.content.length,
        fileName: result.fileName
      };

    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * 获取支持的导出格式
   */
  getSupportedFormats() {
    return [
      {
        id: 'json',
        name: 'JSON杆件清单',
        description: '详细的杆件和节点数据',
        mimeType: 'application/json',
        extension: 'json'
      },
      {
        id: 'instance',
        name: '实例JSON',
        description: '完整的结构实例数据，可重新导入',
        mimeType: 'application/json',
        extension: 'json'
      },
      {
        id: 'ifc',
        name: 'IFC文件',
        description: 'BIM行业标准格式',
        mimeType: 'application/ifc',
        extension: 'ifc'
      },
      {
        id: 'svg',
        name: 'SVG图纸',
        description: '2D矢量图纸格式',
        mimeType: 'image/svg+xml',
        extension: 'svg'
      }
    ];
  }

  /**
   * 获取控制器状态
   */
  getStatus() {
    return {
      supportedFormats: this.getSupportedFormats().map(f => f.id),
      pluginManager: !!this.pluginManager,
      uiManager: !!this.uiManager
    };
  }

  /**
   * 销毁控制器
   */
  async destroy() {
    console.log('✅ 导出控制器已销毁');
  }
}