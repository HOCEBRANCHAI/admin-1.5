// src/components/invoice/DeclarationOfUBO.jsx
import React from 'react';
import { Page, Text, View, Document, StyleSheet } from '@react-pdf/renderer';

const styles = StyleSheet.create({
  page: {
    padding: 50,
    backgroundColor: '#fff',
  },
  title: {
    fontSize: 18,
    textAlign: 'center',
    marginBottom: 30, 
    fontWeight: 'bold',
  },
  subtitle: {
    fontSize: 14,
    marginBottom: 10,
    fontWeight: 'bold',
  },
  content: {
    fontSize: 12,
    lineHeight: 1.6,
  },
  section: {
    marginBottom: 20,
  },
  table: {
    display: 'table',
    width: 'auto',
    marginBottom: 20,
    borderStyle: 'solid',
    borderWidth: 1,
    borderColor: '#000',
  },
  tableRow: {
    flexDirection: 'row',
  },
  tableHeader: {
    backgroundColor: '#f0f0f0',
  },
  tableCol: {
    width: '50%',
    borderStyle: 'solid',
    borderWidth: 1,
    borderColor: '#000',
    padding: 5,
  },
  footer: {
    marginTop: 50,
    fontSize: 12,
  },
  signature: {
    marginTop: 70,
    borderTop: '1px solid black',
    paddingTop: 10,
    width: 200,
  },
});

const DeclarationOfUBO = ({ data }) => {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <Text style={styles.title}>DECLARATION OF ULTIMATE BENEFICIAL OWNER</Text>
        
        <View style={styles.content}>
          <View style={styles.section}>
            <Text style={styles.subtitle}>Company Details:</Text>
            <Text>Company Name: {data.companyName}</Text>
            <Text>Registration Number: {data.registrationNumber}</Text>
            <Text>Registered Address: {data.address}</Text>
            <Text>Date of Incorporation: {data.dateOfIncorporation}</Text>
          </View>
          
          <View style={styles.section}>
            <Text style={styles.subtitle}>Declaration:</Text>
            <Text>I, {data.directorName}, in my capacity as Director of {data.companyName}, hereby declare that the following individual(s) is/are the Ultimate Beneficial Owner(s) of the Company as defined by the relevant anti-money laundering legislation.</Text>
          </View>
          
          <View style={styles.section}>
            <Text style={styles.subtitle}>Ultimate Beneficial Owner Details:</Text>
            
            <View style={styles.table}>
              <View style={[styles.tableRow, styles.tableHeader]}>
                <Text style={styles.tableCol}>Detail</Text>
                <Text style={styles.tableCol}>Information</Text>
              </View>
              <View style={styles.tableRow}>
                <Text style={styles.tableCol}>Full Name</Text>
                <Text style={styles.tableCol}>{data.directorName}</Text>
              </View>
              <View style={styles.tableRow}>
                <Text style={styles.tableCol}>Nationality</Text>
                <Text style={styles.tableCol}>Dutch</Text>
              </View>
              <View style={styles.tableRow}>
                <Text style={styles.tableCol}>Date of Birth</Text>
                <Text style={styles.tableCol}>01-01-1980</Text>
              </View>
              <View style={styles.tableRow}>
                <Text style={styles.tableCol}>Residential Address</Text>
                <Text style={styles.tableCol}>123 Residential St, City, Country</Text>
              </View>
              <View style={styles.tableRow}>
                <Text style={styles.tableCol}>Percentage of Ownership</Text>
                <Text style={styles.tableCol}>100%</Text>
              </View>
            </View>
          </View>
          
          <View style={styles.footer}>
            <Text>I confirm that the information provided in this declaration is correct to the best of my knowledge and belief.</Text>
            
            <View style={styles.signature}>
              <Text>Signature of Director</Text>
            </View>
          </View>
        </View>
      </Page>
    </Document>
  );
};

export default DeclarationOfUBO;